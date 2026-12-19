import { ActionRowBuilder, ButtonBuilder, ContainerBuilder, MessageFlags } from "discord.js"
import { appEmojiHeading, type AppEmojiName } from "../appEmojis.js"
import { UI_ACCENT, uiNormalize } from "../ui.js"

export const COMPONENTS_V2_FLAGS = MessageFlags.IsComponentsV2

export const CONTAINER_ACCENT = 0x36373e

/** Couleur de bordure déduite de l’icône : erreur en rouge, succès en vert, le reste neutre. */
function noticeAccent(emojiKey: AppEmojiName): number {
  if (emojiKey === "cancel") return UI_ACCENT.danger
  if (emojiKey === "check") return UI_ACCENT.on
  return CONTAINER_ACCENT
}

export function buildNoticeContainer(
  emojiKey: AppEmojiName,
  title: string,
  body: string,
  rows: ActionRowBuilder<ButtonBuilder>[] = []
): ContainerBuilder[] {
  const container = new ContainerBuilder().setAccentColor(noticeAccent(emojiKey))
  container.addTextDisplayComponents((t) => t.setContent(body ? `${appEmojiHeading(emojiKey, title)}\n${uiNormalize(body)}` : appEmojiHeading(emojiKey, title)))
  if (rows.length > 0) {
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addActionRowComponents(...rows)
  }
  return [container]
}

export function noticePayload(
  emojiKey: AppEmojiName,
  title: string,
  body: string,
  options: { ephemeral?: boolean; rows?: ActionRowBuilder<ButtonBuilder>[] } = {}
): { components: ContainerBuilder[]; flags: number } {
  return {
    components: buildNoticeContainer(emojiKey, title, body, options.rows ?? []),
    flags: options.ephemeral ? COMPONENTS_V2_FLAGS | MessageFlags.Ephemeral : COMPONENTS_V2_FLAGS,
  }
}
