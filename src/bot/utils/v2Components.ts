import {
  ButtonInteraction,
  ComponentType,
  Events,
  type APIMessageComponentEmoji,
  type APIMessageTopLevelComponent,
  type JSONEncodable,
  type Client,
  type ModalBuilder,
  type ModalSubmitInteraction,
} from "discord.js"

/**
 * Composants Discord récents (Overflow Menu type 25, Menu Action Item type 26, Color Picker type 28)
 * que discord.js 14.27 ne connaît pas encore : on émet le JSON brut et on ponte les interactions.
 * Référence : https://docs.discord.com/developers/components/reference
 */

export const OVERFLOW_MENU_TYPE = 25
export const MENU_ACTION_ITEM_TYPE = 26
export const COLOR_PICKER_TYPE = 28
const LABEL_TYPE = 18

export const MAX_OVERFLOW_GROUPS = 8
export const MAX_OVERFLOW_ITEMS = 8
export const MAX_RGB_COLOR = 0xffffff

export enum MenuActionStyle {
  Default = 1,
  Danger = 2,
  Link = 3,
}

export type OverflowAction =
  | { customId: string; label: string; description?: string; emoji?: APIMessageComponentEmoji; danger?: boolean; disabled?: boolean }
  | { url: string; label: string; description?: string; emoji?: APIMessageComponentEmoji; disabled?: boolean }

export interface OverflowGroup {
  label?: string
  actions: OverflowAction[]
}

export interface RawComponent<T = Record<string, unknown>> {
  toJSON(): T
}

function clip(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function actionToJSON(action: OverflowAction): Record<string, unknown> {
  const base: Record<string, unknown> = { type: MENU_ACTION_ITEM_TYPE, label: clip(action.label, 80) }
  if (action.description) base.description = clip(action.description, 100)
  if (action.emoji) base.emoji = action.emoji
  if (action.disabled) base.disabled = true
  if ("url" in action) return { ...base, style: MenuActionStyle.Link, url: action.url.slice(0, 512) }
  return { ...base, style: action.danger ? MenuActionStyle.Danger : MenuActionStyle.Default, custom_id: action.customId.slice(0, 100) }
}

/**
 * Construit un Overflow Menu (bouton « ⋯ ») utilisable dans une Action Row (≤ 5 boutons/menus)
 * ou comme `accessory` de Section. Exige `MessageFlags.IsComponentsV2` sur le message.
 * Les groupes vides sont ignorés et le total est tronqué à 8 actions.
 */
export function overflowMenu(groups: OverflowGroup[]): RawComponent {
  let budget = MAX_OVERFLOW_ITEMS
  const jsonGroups: Record<string, unknown>[] = []
  for (const group of groups.slice(0, MAX_OVERFLOW_GROUPS)) {
    const actions = group.actions.slice(0, budget)
    if (!actions.length) continue
    budget -= actions.length
    jsonGroups.push({
      ...(group.label ? { label: clip(group.label, 80) } : {}),
      components: actions.map(actionToJSON),
    })
  }
  if (!jsonGroups.length) throw new Error("overflowMenu: au moins une action est requise")
  const json = { type: OVERFLOW_MENU_TYPE, groups: jsonGroups }
  return { toJSON: () => json }
}

/** Action Row brute contenant des composants déjà sérialisables (boutons builders + overflow). */
export function rawActionRow(components: Array<{ toJSON(): unknown }>): RawComponent {
  const json = { type: ComponentType.ActionRow, components: components.map((c) => c.toJSON()) }
  return { toJSON: () => json }
}

/**
 * Container (builder) + composants bruts ajoutés à la fin : discord.js n'appelle que `toJSON()`
 * sur les composants d'un payload, le résultat est donc utilisable partout où un builder l'est.
 */
export function containerWithRaw(container: { toJSON(): unknown }, extra: RawComponent[]): JSONEncodable<APIMessageTopLevelComponent> {
  const json = container.toJSON() as { components: unknown[] }
  const result = { ...json, components: [...json.components, ...extra.map((c) => c.toJSON())] }
  return { toJSON: () => result as unknown as APIMessageTopLevelComponent }
}

/** Interactions issues d'un Menu Action Item, pontées en ButtonInteraction. */
const bridgedOverflow = new WeakSet<object>()

export function isOverflowAction(interaction: object): boolean {
  return bridgedOverflow.has(interaction)
}

type RawGatewayPacket = { t?: string | null; d?: unknown }
type RawInteraction = { type?: number; data?: { component_type?: number; custom_id?: unknown } }

const ButtonInteractionCtor = ButtonInteraction as unknown as new (client: Client, data: unknown) => ButtonInteraction

/**
 * discord.js 14.27 ignore les interactions `component_type: 26` (« unknown type »).
 * On les rejoue comme des clics de bouton : les handlers existants (customId) fonctionnent tels quels.
 */
export function installOverflowBridge(client: Client): void {
  client.on(Events.Raw, (packet: RawGatewayPacket) => {
    if (packet.t !== "INTERACTION_CREATE") return
    const raw = packet.d as RawInteraction | undefined
    if (raw?.type !== 3 || raw.data?.component_type !== MENU_ACTION_ITEM_TYPE) return
    if (typeof raw.data.custom_id !== "string") return
    try {
      const patched = { ...raw, data: { ...raw.data, component_type: ComponentType.Button } }
      const interaction = new ButtonInteractionCtor(client, patched)
      bridgedOverflow.add(interaction)
      client.emit(Events.InteractionCreate, interaction)
    } catch (error) {
      console.error("[Overflow] Échec du pont d'interaction :", error instanceof Error ? error.message : String(error))
    }
  })
}

/** Label (type 18) contenant un Color Picker (type 28) — modal uniquement. */
export function colorPickerLabel(options: {
  customId: string
  label: string
  description?: string
  defaultColor?: number | null
  required?: boolean
}): Record<string, unknown> {
  const picker: Record<string, unknown> = {
    type: COLOR_PICKER_TYPE,
    custom_id: options.customId.slice(0, 100),
    required: options.required ?? false,
  }
  if (typeof options.defaultColor === "number" && isValidRgb(options.defaultColor)) picker.default = options.defaultColor
  return {
    type: LABEL_TYPE,
    label: clip(options.label, 45),
    ...(options.description ? { description: clip(options.description, 100) } : {}),
    component: picker,
  }
}

/** Sérialise un modal et y ajoute des composants bruts (ex. Color Picker). Max 5 composants top-level. */
export function modalWithRaw(modal: ModalBuilder, extra: Record<string, unknown>[], position: "start" | "end" = "start") {
  const json = modal.toJSON() as unknown as { components: unknown[] }
  json.components = position === "start" ? [...extra, ...json.components] : [...json.components, ...extra]
  json.components = json.components.slice(0, 5)
  return json as unknown as ReturnType<ModalBuilder["toJSON"]>
}

export function isValidRgb(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_RGB_COLOR
}

/**
 * Lit la valeur d'un Color Picker soumis : entier RGB, `null` si laissé vide,
 * `undefined` si le champ est absent (client non à jour, etc.).
 */
export function readColorPicker(interaction: ModalSubmitInteraction, customId: string): number | null | undefined {
  let field: unknown
  try {
    field = interaction.fields.getField(customId)
  } catch {
    return undefined
  }
  if (!field || typeof field !== "object" || !("value" in field)) return undefined
  const value = (field as { value: unknown }).value
  if (value === null) return null
  return isValidRgb(value) ? value : undefined
}

export function rgbToHex(value: number): `#${string}` {
  return `#${value.toString(16).padStart(6, "0")}`
}

export function hexToRgb(hex: string | null | undefined): number | null {
  if (!hex) return null
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim())
  return match ? parseInt(match[1], 16) : null
}
