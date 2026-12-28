// Persist a whitelisted mascot key in the existing public avatar_type field.
// The legacy avatar_animal enum and all existing uploaded photo paths stay intact.
export const MASCOTS = [
  { key:'dog', label:'강아지', src:'/apple-touch-icon.png' },
  { key:'cat', label:'고양이', src:'/avatars/cat.webp' },
  { key:'rabbit', label:'토끼', src:'/avatars/rabbit.webp' },
  { key:'fox', label:'여우', src:'/avatars/fox.webp' },
  { key:'bear', label:'곰', src:'/avatars/bear.webp' },
  { key:'turtle', label:'거북이', src:'/avatars/turtle.webp' },
  { key:'penguin', label:'펭귄', src:'/avatars/penguin.webp' },
  { key:'squirrel', label:'다람쥐', src:'/avatars/squirrel.webp' },
] as const

export type MascotKey = typeof MASCOTS[number]['key']

export function mascotFor(avatarType:unknown) {
  // Older profiles used "animal" and all displayed the original dog.
  // Unknown or externally supplied values cannot become image URLs.
  return MASCOTS.find(m=>avatarType==='mascot:'+m.key) || MASCOTS[0]
}

export function mascotType(key:MascotKey):string {
  return 'mascot:'+(MASCOTS.find(m=>m.key===key)?.key||'dog')
}

export function legacyMascotAnimal(key:MascotKey) {
  // Keep existing integrations using the old enum compatible. New animals
  // have their real identity in avatar_type, not an invented enum value.
  return key==='turtle'||key==='squirrel'?'dog':key
}
