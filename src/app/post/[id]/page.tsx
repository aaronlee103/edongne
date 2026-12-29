import { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase-server'
import { splitEditorialHeadline, editorialDeckPreview } from '@/lib/article-presentation'
import { socialImage } from '@/lib/newsroom/rules'
import { editorialThumbnail, isLocalEditorialArt } from '@/lib/editorial-thumbnail'
import PostContent from './PostContent'

// ISR: 60초마다 재생성
export const revalidate = 60

// React cache only deduplicates this request: unpublished/deleted content
// is never placed into a persistent shared cache.
const getPost = cache(async (id: string) => {
  const supabase = createServerSupabase()
  const { data } = await supabase.from('posts')
    .select('id,title,content,thumbnail,category,created_at,type,region,town,user_id,image_url,published,moderation_hidden,sources,users(nickname,avatar_animal,avatar_type,avatar_path)')
    .eq('id', id).single()
  if (data?.published === false || data?.moderation_hidden) {
    // Hide from public article URLs as well as lists, while retaining
    // editing/preview access for the author and existing admin roles.
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    if (data.type !== 'community' || user.id !== data.user_id || data.moderation_hidden) {
      const { data: profile } = await supabase.from('users').select('role').eq('id',user.id).single()
      if (!profile || !['super','editor'].includes(profile.role)) return null
    }
  }
  return data
})

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.edongne.com'

const CATEGORY_LABELS: Record<string, string> = {
  free: '자유', qna: '질문답변', info: '정보', buysell: '사고팔고',
  jobs: '구인구직', housing: '렌트/룸메', topic: '토픽', editor: '에디터 픽',
  neighborhood: '이동네어때', realestate: '부동산', legal: '부동산 법률',
  living: '생활정보', construction: '건축/인테리어', finance: '주택융자',
}

function stripMarkdown(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/\n{2,}/g, ' ')
    .trim()
}

function extractFirstImage(content: string): string | null {
  const match = content.match(/!\[[^\]]*\]\(([^)]+)\)/)
  return match ? match[1] : null
}

export async function generateMetadata(
  { params }: { params: { id: string } }
): Promise<Metadata> {
  const post = await getPost(params.id)

  if (!post) {
    return {
      title: '게시글을 찾을 수 없습니다',
      description: '요청하신 게시글이 삭제되었거나 존재하지 않습니다.',
      robots: {
        index: false,
        follow: false,
        googleBot: { index: false, follow: false },
      },
    }
  }

  const plainContent = stripMarkdown(post.content || '')
  const titles=post.type==='magazine'?splitEditorialHeadline(post.title):{headline:post.title,deck:''}
  const description = (editorialDeckPreview(titles.deck).summary||plainContent).substring(0,160)
  const thumbnail = editorialThumbnail(post)
  const ogImage = thumbnail&&isLocalEditorialArt(thumbnail) ? new URL(thumbnail, SITE_URL).href : thumbnail || extractFirstImage(post.content || '') || null
  const archivedImage = isLocalEditorialArt(thumbnail)
  const categoryLabel = CATEGORY_LABELS[post.category] || post.category
  const pageUrl = `${SITE_URL}/post/${params.id}`

  return {
    title: titles.headline,
    ...((post.published === false || post.moderation_hidden) && {robots: {index:false,follow:false}}),
    description,
    openGraph: {
      title: titles.headline,
      description,
      url: pageUrl,
      type: 'article',
      publishedTime: post.created_at,
      section: categoryLabel,
      siteName: '이동네',
      locale: 'ko_KR',
      ...(ogImage && { images: [{ url: socialImage(ogImage), width: archivedImage ? 768 : 1200, height: archivedImage ? 432 : 630, alt: titles.headline }] }),
    },
    twitter: {
      card: ogImage ? 'summary_large_image' : 'summary',
      title: titles.headline,
      description,
      ...(ogImage && { images: [socialImage(ogImage)] }),
    },
    alternates: {
      canonical: pageUrl,
    },
  }
}

export default async function PostPage({ params }: { params: { id: string } }) {
  const post = await getPost(params.id)

  // Return proper 404 status for deleted/missing posts (prevents Soft 404 SEO issue)
  if (!post) {
    notFound()
  }

  // JSON-LD 구조화 데이터 (구글 뉴스/리치 결과)
  // 이미지 우선순위: 썸네일 > 본문 첫 이미지 > 사이트 기본 아이콘 (폴백)
  const thumbnail = editorialThumbnail(post)
  const archivedImage = isLocalEditorialArt(thumbnail)
  const articleImage =
    (archivedImage && thumbnail ? new URL(thumbnail, SITE_URL).href : thumbnail) ||
    (post?.content ? extractFirstImage(post.content) : null) ||
    `${SITE_URL}/apple-touch-icon.png`

  const jsonLd = post ? {
    '@context': 'https://schema.org',
    '@type': post.type === 'magazine' ? 'NewsArticle' : 'Article',
    headline: post.type==='magazine'?splitEditorialHeadline(post.title).headline:post.title,
    description: stripMarkdown(post.content || '').substring(0, 160),
    datePublished: post.created_at,
    dateModified: post.created_at,
    author: {
      '@type': 'Person',
      name: (post.users as any)?.nickname || '이동네',
    },
    publisher: {
      '@type': 'Organization',
      name: '이동네',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/apple-touch-icon.png`,
        width: 180,
        height: 180,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/post/${params.id}`,
    },
    image: {
      '@type': 'ImageObject',
      url: articleImage,
      width: archivedImage ? 768 : 1536,
      height: archivedImage ? 432 : 1024,
    },
    articleSection: CATEGORY_LABELS[post.category] || post.category,
    inLanguage: 'ko',
    isAccessibleForFree: true,
  } : null

  const breadcrumbJsonLd = post ? {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: post.type === 'magazine' ? '매거진' : '커뮤니티', item: `${SITE_URL}${post.type === 'magazine' ? '/' : '/board'}` },
      { '@type': 'ListItem', position: 3, name: post.title },
    ],
  } : null

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}
      <PostContent key={post.id} initialPost={post} />
    </>
  )
}
