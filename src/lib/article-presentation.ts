/** Keep published metadata and the complete title intact; split only the visible headline. */
export function splitEditorialHeadline(title: string): {headline: string; deck: string} {
  const clean=title.trim()
  const divider=clean.match(/\s+[—–]\s+/)
  if(divider?.index!==undefined && clean.length>48){
    const first=clean.slice(0,divider.index).trim()
    const second=clean.slice(divider.index+divider[0].length).trim()
    const vague=/^\d{1,2}월\s*\d{1,2}일/.test(first)||/(서명했다|거부권을 행사했다|발표했다)$/.test(first)
    if(!vague&&first.length>=10&&first.length<=72&&second) return {headline:first,deck:second}
    if(vague&&second){
      const pivot=second.indexOf(': ')
      const candidate=pivot===-1?second:second.slice(0,pivot).trim()
      if(candidate.length>=14&&candidate.length<=95)
        return {headline:candidate,deck:[first,pivot===-1?'':second.slice(pivot+2).trim()].filter(Boolean).join(' · ')}
    }
  }
  // Do not arbitrarily truncate a title with no meaningful editorial split.
  const colon=clean.indexOf(': ')
  if(clean.length>90&&colon>=16&&colon<=78) return {headline:clean.slice(0,colon),deck:clean.slice(colon+2).trim()}
  return {headline:clean,deck:''}
}

export type ArticleSection={id:string;title:string;level:number}

function escapeHtml(text:string):string {
  return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;')
}
function validUrl(raw:string):string|null {
  const url=raw.trim()
  return /^https?:\/\//i.test(url)||/^\/(?!\/)[^\\\r\n]*$/.test(url)?url:null
}
function inline(text:string):string {
  const pattern=/(!?)\[([^\]\n]*)\]\(([^)\n]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g
  let html='',end=0
  for(const match of text.matchAll(pattern)){
    const index=match.index??0
    html+=escapeHtml(text.slice(end,index))
    if(match[3]!==undefined){
      const url=validUrl(match[3])
      const label=escapeHtml(match[2]||'')
      if(match[1]==='!') html+=url?`<img src="${escapeHtml(url)}" alt="${label}" loading="lazy" decoding="async" />`:label
      else html+=url?`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label||escapeHtml(url)}</a>`:label
    }else if(match[4]!==undefined)html+=`<strong>${escapeHtml(match[4])}</strong>`
    else if(match[5]!==undefined)html+=`<em>${escapeHtml(match[5])}</em>`
    else if(match[6]!==undefined)html+=`<code>${escapeHtml(match[6])}</code>`
    end=index+match[0].length
  }
  return html+escapeHtml(text.slice(end))
}

function cells(line:string){
  return line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(cell=>cell.trim())
}
function tableDivider(line:string){
  const parts=cells(line)
  return line.includes('|')&&parts.length>1&&parts.every(cell=>/^:?-{3,}:?$/.test(cell))
}
export function stripLeadingThumbnailImage(content:string,thumbnailUrl?:string|null){
  if(!thumbnailUrl||!content)return content
  const match=content.slice(0,300).match(/!\[([^\]]*)\]\(([^)]+)\)/)
  if(!match)return content
  const fileName=(url:string)=>url.split('?')[0].split('/').pop()||''
  const first=match[2].trim()
  return first===thumbnailUrl||fileName(first)===fileName(thumbnailUrl)?content.replace(match[0],'').trimStart():content
}
/**
 * Block-based rendering of the magazine's existing Markdown (headings, lists,
 * tables, images, links). Escape all user-provided text and attributes.
 * Structured article metadata is deliberately not changed.
 */
export function renderEditorialBody(content:string):{html:string;sections:ArticleSection[]} {
  const lines=(content||'').replace(/\r\n?/g,'\n').split('\n')
  const blocks:string[]=[],sections:ArticleSection[]=[]
  let i=0
  const heading=/^(#{1,6})\s+(.+)$/
  const bullet=/^\s*[-*+]\s+(.+)$/
  const ordered=/^\s*\d+[.)]\s+(.+)$/
  const rule=/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/
  const standaloneImage=/^\s*!\[[^\]]*\]\([^)]+\)\s*$/
  const isTable=(j:number)=>j+1<lines.length&&lines[j].includes('|')&&tableDivider(lines[j+1])
  const blockStart=(j:number)=>!lines[j]?.trim()||heading.test(lines[j])||bullet.test(lines[j])||ordered.test(lines[j])||rule.test(lines[j])||isTable(j)||/^\s*>\s?/.test(lines[j])||/^\s*```/.test(lines[j])||standaloneImage.test(lines[j])
  while(i<lines.length){
    const line=lines[i]
    if(!line.trim()){i++;continue}
    const h=line.match(heading)
    if(h){
      const level=Math.max(2,Math.min(4,h[1].length))
      const id=`article-section-${sections.length+1}`
      const title=h[2].replace(/\s+#+\s*$/,'').trim()
      sections.push({id,title:title.replace(/\*\*/g,''),level})
      blocks.push(`<h${level} id="${id}">${inline(title)}</h${level}>`);i++;continue
    }
    if(isTable(i)){
      const header=cells(line)
      i+=2
      const rows:string[][]=[]
      while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')&&!heading.test(lines[i]))rows.push(cells(lines[i++]))
      blocks.push(`<div class="article-table-wrap"><table><thead><tr>${header.map(c=>`<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)
      continue
    }
    if(rule.test(line)){blocks.push('<hr />');i++;continue}
    if(/^\s*```/.test(line)){
      i++;const code:string[]=[]
      while(i<lines.length&&!/^\s*```/.test(lines[i]))code.push(lines[i++])
      if(i<lines.length)i++
      blocks.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);continue
    }
    const listType=bullet.test(line)?'ul':ordered.test(line)?'ol':null
    if(listType){
      const matcher=listType==='ul'?bullet:ordered
      const items:string[]=[]
      while(i<lines.length&&matcher.test(lines[i]))items.push(`<li>${inline(lines[i++].match(matcher)![1])}</li>`)
      blocks.push(`<${listType}>${items.join('')}</${listType}>`);continue
    }
    if(/^\s*>\s?/.test(line)){
      const quotes:string[]=[]
      while(i<lines.length&&/^\s*>\s?/.test(lines[i]))quotes.push(inline(lines[i++].replace(/^\s*>\s?/,'')))
      blocks.push(`<blockquote>${quotes.join('<br />')}</blockquote>`);continue
    }
    if(standaloneImage.test(line)){blocks.push(`<figure>${inline(line.trim())}</figure>`);i++;continue}
    const paragraph=[inline(line)]
    i++
    while(i<lines.length&&!blockStart(i))paragraph.push(inline(lines[i++]))
    blocks.push(`<p>${paragraph.join('<br />')}</p>`)
  }
  return {html:blocks.join('\n'),sections}
}
