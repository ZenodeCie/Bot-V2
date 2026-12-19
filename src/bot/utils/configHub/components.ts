import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  ContainerBuilder,
  type APIMessageComponentEmoji,
  type ActionRowBuilder as ActionRowBuilderType,
  type InteractionUpdateOptions,
  type MessageReplyOptions,
} from "discord.js"
import { botRuntime } from "../../config.js"
import { resolveSupportUrl } from "../../../shared/botConfig.js"
import { appEmojiComponent } from "../appEmojis.js"
import { COMPONENTS_V2_FLAGS, CONTAINER_ACCENT } from "../giveaway/notice.js"
import { overflowMenu, rawActionRow, type OverflowAction, type RawComponent } from "../v2Components.js"
import { CFG_BACK, CFG_CLOSE } from "./constants.js"

export type HubComponents = Array<ContainerBuilder | ActionRowBuilderType<ButtonBuilder> | RawComponent>

/** Limite Discord : 40 composants (récursifs) par message Components V2. */
const MAX_MESSAGE_COMPONENTS = 40

function countComponents(node: unknown): number {
  if (!node || typeof node !== "object") return 0
  const record = node as Record<string, unknown>
  let total = typeof record.type === "number" ? 1 : 0
  if (Array.isArray(record.components)) total += record.components.reduce((sum: number, c) => sum + countComponents(c), 0)
  if (Array.isArray(record.groups)) total += record.groups.reduce((sum: number, g) => sum + countComponents(g), 0)
  if (record.accessory) total += countComponents(record.accessory)
  if (record.component) total += countComponents(record.component)
  return total
}

export function countHubComponents(components: HubComponents): number {
  return components.reduce((sum, c) => sum + countComponents(c.toJSON()), 0)
}

function asEmoji(value: ReturnType<typeof appEmojiComponent>): APIMessageComponentEmoji | undefined {
  if (typeof value === "string") return { name: value }
  return value && typeof value === "object" ? (value as APIMessageComponentEmoji) : undefined
}

/** Actions du menu « ⋯ » des panneaux /config (rafraîchir, hub, fermer, support). */
export function panelOverflowActions(options: { refreshId?: string; showHub?: boolean }): OverflowAction[] {
  const actions: OverflowAction[] = []
  if (options.refreshId) {
    actions.push({ customId: options.refreshId, label: "Rafraîchir", description: "Recharger ce panneau", emoji: asEmoji(appEmojiComponent("cog")) })
  }
  if (options.showHub) {
    actions.push({ customId: CFG_BACK, label: "Hub principal", description: "Revenir à la liste des modules", emoji: asEmoji(appEmojiComponent("settings")) })
  }
  actions.push({ customId: CFG_CLOSE, label: "Fermer le panneau", description: "Supprimer ce message", danger: true })
  return actions
}

export function supportOverflowAction(): OverflowAction {
  return { url: resolveSupportUrl(botRuntime.raw), label: "Serveur support", description: "Besoin d'aide ? Rejoignez le support" }
}

function backButton(backId: string): ButtonBuilder {
  return new ButtonBuilder()
    .setCustomId(backId)
    .setLabel("Retour")
    .setEmoji(appEmojiComponent("file"))
    .setStyle(ButtonStyle.Secondary)
}

/**
 * Ajoute le container « Retour » ; si le budget de 40 composants le permet,
 * le bouton est accompagné d'un Overflow Menu (rafraîchir / hub / fermer / support).
 */
export function appendBackButton(containers: HubComponents, backId: string, refreshId?: string): HubComponents {
  const groups = [
    { label: "Panneau", actions: panelOverflowActions({ refreshId, showHub: backId !== CFG_BACK }) },
    { actions: [supportOverflowAction()] },
  ]
  const withOverflow = {
    type: ComponentType.Container,
    accent_color: CONTAINER_ACCENT,
    components: [rawActionRow([backButton(backId), overflowMenu(groups)]).toJSON()],
  }
  const budget = MAX_MESSAGE_COMPONENTS - countHubComponents(containers)
  if (countComponents(withOverflow) <= budget) return [...containers, { toJSON: () => withOverflow }]

  const back = new ContainerBuilder().setAccentColor(CONTAINER_ACCENT)
  back.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().setComponents(backButton(backId)))
  return [...containers, back]
}

type V2Components = NonNullable<MessageReplyOptions["components"]>

export function configReplyPayload(components: HubComponents): MessageReplyOptions {
  return { components: components as unknown as V2Components, flags: COMPONENTS_V2_FLAGS }
}

export function configUpdatePayload(components: HubComponents): InteractionUpdateOptions {
  return { components: components as unknown as V2Components, flags: COMPONENTS_V2_FLAGS }
}

export { COMPONENTS_V2_FLAGS, CONTAINER_ACCENT }
