import { appEmojiHeading, appEmojiText, type AppEmojiName } from "./appEmojis.js"

/**
 * Kit visuel partagé des panneaux Components V2 : mêmes en-têtes, statuts, lignes et
 * couleurs partout. Que du texte → aucun composant supplémentaire (limite 40/message).
 */

export const UI_ACCENT = {
  neutral: 0x36373e,
  on: 0x3ba55d,
  off: 0x4e5058,
  danger: 0xda373c,
  warning: 0xf0b232,
} as const

/** Couleur de bordure du container selon l'état du module. */
export function stateAccent(enabled: boolean): number {
  return enabled ? UI_ACCENT.on : UI_ACCENT.off
}

const EMPTY = "*Non défini*"

/** `# emoji 〃 Titre` suivi d'un sous-titre discret (`-#`). */
export function uiHeader(emoji: AppEmojiName, title: string, subtitle?: string): string {
  return subtitle ? `${appEmojiHeading(emoji, title)}\n-# ${subtitle}` : appEmojiHeading(emoji, title)
}

/** Titre de bloc (`### emoji Titre`) pour structurer un panneau. */
export function uiSection(emoji: AppEmojiName | null, title: string): string {
  return `### ${emoji ? `${appEmojiText(emoji)} ` : ""}${title}`
}

/** Ligne de propriété : `> emoji **Libellé** : valeur`. */
export function uiField(emoji: AppEmojiName | null, label: string, value: string): string {
  return `> ${emoji ? `${appEmojiText(emoji)} ` : ""}**${label}** : ${value}`
}

/** Concatène des lignes en ignorant les valeurs vides (`false`, `null`, `""`). */
export function uiLines(...lines: Array<string | false | null | undefined>): string {
  return lines.filter((line): line is string => Boolean(line)).join("\n")
}

/** Petite note grise en bas de bloc. */
export function uiHint(text: string): string {
  return `-# ${text}`
}

/** Citation descriptive en italique (style historique du bot). */
export function uiQuote(text: string): string {
  return text
    .split("\n")
    .map((line) => (line ? `> *${line}*` : ">"))
    .join("\n")
}

export function uiStatus(enabled: boolean): string {
  return enabled ? `${appEmojiText("check")} **Activé**` : `${appEmojiText("cancel")} *Désactivé*`
}

export function uiYesNo(value: boolean): string {
  return value ? `${appEmojiText("check")} Oui` : `${appEmojiText("cancel")} Non`
}

export function uiCode(value: string | number): string {
  return `\`${value}\``
}

export function uiChannel(id: string | null | undefined): string {
  return id ? `<#${id}>` : EMPTY
}

export function uiRole(id: string | null | undefined): string {
  return id ? `<@&${id}>` : EMPTY
}

export function uiUser(id: string | null | undefined): string {
  return id ? `<@${id}>` : EMPTY
}

/** Liste de rôles : 3 premiers mentionnés, le reste résumé (`+2`). */
export function uiRoles(ids: readonly string[], max = 3): string {
  if (!ids.length) return EMPTY
  const shown = ids.slice(0, max).map((id) => `<@&${id}>`).join(" ")
  return ids.length > max ? `${shown} \`+${ids.length - max}\`` : shown
}

export function uiEmpty(value: string | null | undefined): string {
  return value?.trim() ? value : EMPTY
}

/** Barre de progression texte (ex. `▰▰▰▱▱ 60%`). */
export function uiProgress(value: number, max: number, width = 10): string {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const filled = Math.round(ratio * width)
  return `\`${"▰".repeat(filled)}${"▱".repeat(width - filled)}\` ${Math.round(ratio * 100)}%`
}
