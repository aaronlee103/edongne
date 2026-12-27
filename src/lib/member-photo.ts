const AVATAR_PATH=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.jpg$/
export function isAvatarPath(path:unknown):path is string{
  return typeof path==='string'&&AVATAR_PATH.test(path)
}
export function avatarPublicUrl(path:unknown):string|null {
  const base=process.env.NEXT_PUBLIC_SUPABASE_URL
  if(!base||!isAvatarPath(path))return null
  return base.replace(/\/$/,'')+'/storage/v1/object/public/avatars/'+path
}
export function ownsAvatar(path:unknown,userId:string):path is string {
  return isAvatarPath(path)&&path.startsWith(userId+'/')
}
export async function prepareAvatar(file:File):Promise<Blob>{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('JPG, PNG, WebP 이미지(10MB 이하)를 선택해 주세요.')
  const bmp=await createImageBitmap(file)
  try{
    if(!bmp.width||!bmp.height||bmp.width*bmp.height>40_000_000)throw new Error('이미지 크기가 너무 큽니다. 작은 사진을 선택해 주세요.')
    const canvas=document.createElement('canvas')
    const side=Math.min(bmp.width,bmp.height)
    canvas.width=512;canvas.height=512
    const ctx=canvas.getContext('2d')
    if(!ctx)throw new Error('이미지 처리를 지원하지 않는 브라우저입니다.')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,512,512)
    ctx.drawImage(bmp,(bmp.width-side)/2,(bmp.height-side)/2,side,side,0,0,512,512)
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',0.84))
    if(!blob||blob.type!=='image/jpeg'||blob.size>1048576)throw new Error('이미지를 변환하지 못했습니다.')
    return blob
  }finally{bmp.close()}
}
