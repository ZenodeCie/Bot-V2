import { ButtonStyle, EmbedBuilder, type ButtonBuilder, type ColorResolvable, type ContainerBuilder } from "discord.js"
import { appEmojiComponent, appEmojiHeading, appEmojiText, type AppEmojiName } from "./appEmojis.js"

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

/** Concatène des lignes ; `false`/`null`/`undefined` sont ignorés, `""` donne une ligne vide. */
export function uiLines(...lines: Array<string | false | null | undefined>): string {
  return lines.filter((line): line is string => typeof line === "string").join("\n")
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

// ---------------------------------------------------------------------------
// Briques de container (mêmes patterns dans tous les panneaux)
// ---------------------------------------------------------------------------

export interface UiToggleHeader {
  emoji: AppEmojiName
  title: string
  subtitle: string
  enabled: boolean
  customId: string
  /** Lignes supplémentaires sous l'état (résumé rapide). */
  extra?: Array<string | false | null | undefined>
}

/** En-tête + état du module + bouton Activer/Désactiver en accessoire, puis séparateur. */
export function addToggleHeader(container: ContainerBuilder, header: UiToggleHeader): ContainerBuilder {
  container.addSectionComponents((section) =>
    section
      .addTextDisplayComponents((t) =>
        t.setContent(
          uiLines(uiHeader(header.emoji, header.title, header.subtitle), "", uiField(null, "État", uiStatus(header.enabled)), ...(header.extra ?? []))
        )
      )
      .setButtonAccessory((btn) =>
        btn
          .setCustomId(header.customId)
          .setLabel(header.enabled ? "Désactiver" : "Activer")
          .setEmoji(appEmojiComponent("power"))
          .setStyle(header.enabled ? ButtonStyle.Danger : ButtonStyle.Success)
      )
  )
  return container.addSeparatorComponents((s) => s.setDivider(true))
}

/** En-tête simple (sans interrupteur), puis séparateur. */
export function addHeader(container: ContainerBuilder, emoji: AppEmojiName, title: string, subtitle?: string): ContainerBuilder {
  container.addTextDisplayComponents((t) => t.setContent(uiHeader(emoji, title, subtitle)))
  return container.addSeparatorComponents((s) => s.setDivider(true))
}

/** Ligne texte + bouton « Modifier » en accessoire. */
export function addEditRow(container: ContainerBuilder, content: string, customId: string, label = "Modifier"): ContainerBuilder {
  return container.addSectionComponents((section) =>
    section
      .addTextDisplayComponents((t) => t.setContent(content))
      .setButtonAccessory((btn) => btn.setCustomId(customId).setLabel(label).setStyle(ButtonStyle.Secondary))
  )
}

/** Bouton interrupteur Oui/Non homogène. */
export function toggleButton(btn: ButtonBuilder, customId: string, enabled: boolean): ButtonBuilder {
  return btn
    .setCustomId(customId)
    .setLabel(enabled ? "Activé" : "Désactivé")
    .setEmoji(appEmojiComponent(enabled ? "check" : "cancel"))
    .setStyle(enabled ? ButtonStyle.Success : ButtonStyle.Secondary)
}

/** Ligne « option booléenne » : libellé + Oui/Non + note, interrupteur en accessoire. */
export function addToggleRow(container: ContainerBuilder, label: string, enabled: boolean, customId: string, hint?: string): ContainerBuilder {
  return container.addSectionComponents((section) =>
    section
      .addTextDisplayComponents((t) => t.setContent(uiLines(uiField(null, label, uiYesNo(enabled)), hint && uiHint(hint))))
      .setButtonAccessory((btn) => toggleButton(btn, customId, enabled))
  )
}

/** Ligne « retirer » discrète (bouton gris désactivé si rien à retirer). */
export function addClearRow(container: ContainerBuilder, hint: string, customId: string, disabled: boolean): ContainerBuilder {
  return container.addSectionComponents((section) =>
    section
      .addTextDisplayComponents((t) => t.setContent(uiHint(hint)))
      .setButtonAccessory((btn) =>
        btn.setCustomId(customId).setEmoji(appEmojiComponent("cancel")).setStyle(ButtonStyle.Secondary).setDisabled(disabled)
      )
  )
}

/** Ligne « Publier / actualiser » : salon cible + bouton vert (désactivé sans salon). */
export function addPublishRow(container: ContainerBuilder, channelId: string | null, customId: string): ContainerBuilder {
  return container.addSectionComponents((section) =>
    section
      .addTextDisplayComponents((t) =>
        t.setContent(
          uiLines(
            uiField(null, "Publication", channelId ? uiChannel(channelId) : "*Choisissez d'abord un salon*"),
            uiHint("Envoie ou met à jour le message dans le salon")
          )
        )
      )
      .setButtonAccessory((btn) =>
        btn.setCustomId(customId).setLabel("Publier").setEmoji(appEmojiComponent("check")).setStyle(ButtonStyle.Success).setDisabled(!channelId)
      )
  )
}

// ---------------------------------------------------------------------------
// Embeds (logs, réponses de commandes)
// ---------------------------------------------------------------------------

const LEGACY_FIELD = /^> \*\*\*([^*]+?) ?:\*\* ?(.*)$/

/**
 * Convertit l'ancien format `> ***Libellé :** valeur*` en `> **Libellé** : valeur`.
 * L'astérisque final n'est retiré que s'il ferme l'italique d'ouverture (nombre impair dans la valeur),
 * ce qui corrige au passage les italiques jamais refermés.
 */
export function uiNormalize(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      const match = LEGACY_FIELD.exec(line)
      if (!match) return line
      let value = match[2]
      const stars = (value.match(/\*/g) ?? []).length
      if (stars % 2 === 1 && value.endsWith("*")) value = value.slice(0, -1)
      return uiField(null, match[1].trim(), value.trim())
    })
    .join("\n")
}

export interface UiEmbedOptions {
  subtitle?: string
  color?: ColorResolvable | null
  timestamp?: boolean
}

/** Embed homogène : en-tête du kit + corps normalisé, horodatage optionnel. */
export function uiEmbed(emoji: AppEmojiName, title: string, body: string, options: UiEmbedOptions = {}): EmbedBuilder {
  const content = body ? `${uiHeader(emoji, title, options.subtitle)}\n${uiNormalize(body)}` : uiHeader(emoji, title, options.subtitle)
  const embed = new EmbedBuilder().setTitle(" ").setDescription(content.slice(0, 4096))
  if (options.color) embed.setColor(options.color)
  if (options.timestamp) embed.setTimestamp()
  return embed
}
