/** Caractères placés en tête de pseudo pour remonter dans la liste des membres. */
const HOIST_PREFIX = /^[^\p{L}\p{N}]+/u
/** Diacritiques combinants (zalgo) et caractères invisibles. */
const COMBINING = /[\u0300-\u036f\u0489\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g
const INVISIBLE = /[\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g

export const FALLBACK_NAME = "Pseudo modéré"
const MAX_NICK_LENGTH = 32

export function isHoisted(name: string): boolean {
  return HOIST_PREFIX.test(name)
}

export function dehoistName(name: string): string {
  return name.replace(HOIST_PREFIX, "").trim().slice(0, MAX_NICK_LENGTH) || FALLBACK_NAME
}

/** Ramène un pseudo « fancy » (lettres mathématiques, pleine chasse, zalgo…) vers du texte lisible. */
export function decancerName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(COMBINING, "").replace(INVISIBLE, "").replace(/\s{2,}/g, " ").trim()
  return dehoistName(cleaned)
}
