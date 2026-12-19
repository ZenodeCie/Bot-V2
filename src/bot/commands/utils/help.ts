import type { Client, Interaction, Message, MessageComponentInteraction } from "discord.js"
import {
  ApplicationCommandOptionType,
  ComponentType,
  ContainerBuilder,
  MessageFlags,
  StringSelectMenuBuilder,
  type APIMessageTopLevelComponent,
  type JSONEncodable,
  type PermissionsBitField,
} from "discord.js"
import type { Command } from "../../types.js"
import buildErrorEmbed from "../../utils/errorEmbed.js"
import {
  appEmoji,
  appEmojiHeading,
  appEmojiOrFallback,
  appEmojiText,
  type AppEmojiName,
} from "../../utils/appEmojis.js"
import { supportOverflowAction } from "../../utils/configHub/components.js"
import { overflowMenu } from "../../utils/v2Components.js"

const HOME_VALUE = "__home__"
const MAX_SEARCH_RESULTS = 15
const SELECT_ID = "help-category"

const CATEGORY_EMOJIS: Record<string, AppEmojiName> = {
  utils: "cog",
  dev: "settings",
  moderation: "cancel",
  blacklist: "cancel",
  antiraid: "power",
  aeroport: "people",
  captcha: "check",
  giveaway: "add",
  logs: "file",
  levels: "people",
  informationpanel: "pin",
  "message-horaire": "loop",
  stafflist: "people",
  rules: "file",
  invitations: "people",
}

const FALLBACK_EMOJI: AppEmojiName = "pin"
const HOME_EMOJI: AppEmojiName = "pin"

const CATEGORY_LABELS: Record<string, string> = {
  utils: "Utilitaires",
  dev: "Développeur",
  moderation: "Modération",
  blacklist: "Blacklist",
  antiraid: "Anti-raid",
  aeroport: "Aéroport",
  captcha: "Captcha",
  giveaway: "Giveaway",
  logs: "Logs",
  levels: "Niveaux",
  informationpanel: "Panneau d'information",
  "message-horaire": "Messages horaires",
  stafflist: "Liste du staff",
  rules: "Règlement",
  invitations: "Invitations",
}

function capitalize(value: string): string {
  if (!value) return value
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category.toLowerCase()] ?? capitalize(category)
}

function categoryEmoji(category: string): AppEmojiName {
  return CATEGORY_EMOJIS[category.toLowerCase()] ?? FALLBACK_EMOJI
}

function toSelectEmoji(name: AppEmojiName): { id: string } | string {
  const custom = appEmoji(name)
  if (custom) return custom
  return appEmojiOrFallback(name)
}

function uniqueCategories(commands: Command[]): string[] {
  return [...new Set(commands.map((c) => c.category))].sort((a, b) =>
    categoryLabel(a).localeCompare(categoryLabel(b), "fr")
  )
}

function formatPermission(permission: unknown): string {
  return typeof permission === "string" ? permission : String(permission)
}

function formatUsage(client: Client, command: Command): string {
  return `\`${client.prefix}${command.name}${command.usage ? ` ${command.usage}` : ""}\``
}

const CONTAINER_ACCENT = 0x36373e
const HELP_HOME_ID = "help-home"
const HELP_CLOSE_ID = "help-close"

type HelpComponents = JSONEncodable<APIMessageTopLevelComponent>[]

/** Les commandes restreintes (owner/developer) ne sont jamais listées dans l'aide. */
function listedCommands(client: Client): Command[] {
  return [...client.commands.values()].filter((command) => !command.access)
}

/** Vrai si l'utilisateur possède toutes les permissions requises par la commande. */
function canUse(command: Command, perms: Readonly<PermissionsBitField> | null | undefined): boolean {
  if (!command.permissions.length) return true
  return Boolean(perms?.has(command.permissions))
}

function commandLine(client: Client, c: Command, perms?: Readonly<PermissionsBitField> | null): string {
  const lock = canUse(c, perms) ? "" : " 🔒"
  return `> \`${client.prefix}${c.name}\`${lock} — *${c.description}*`
}

function helpOverflow() {
  return overflowMenu([
    {
      label: "Aide",
      actions: [
        { customId: HELP_HOME_ID, label: "Accueil", description: "Revenir à la liste des catégories" },
        { customId: HELP_CLOSE_ID, label: "Fermer", description: "Supprimer ce message", danger: true },
      ],
    },
    { actions: [supportOverflowAction()] },
  ])
}

/** Même structure que le hub /config : titre, citation + menu « ⋯ », compteur, contenu, menu déroulant. */
function helpContainer(heading: string, intro: string, stats: string, body: string | null, select: StringSelectMenuBuilder | null): HelpComponents {
  const container = new ContainerBuilder().setAccentColor(CONTAINER_ACCENT)
  container.addTextDisplayComponents((t) => t.setContent(heading))
  container.addSeparatorComponents((s) => s.setSpacing(1))
  const head = container.toJSON()
  const section = {
    type: ComponentType.Section,
    components: [{ type: ComponentType.TextDisplay, content: intro }],
    accessory: helpOverflow().toJSON(),
  }
  const rest = new ContainerBuilder()
  rest.addTextDisplayComponents((t) => t.setContent(stats))
  if (body) {
    rest.addSeparatorComponents((s) => s.setDivider(true))
    rest.addTextDisplayComponents((t) => t.setContent(body.slice(0, 3500)))
  }
  if (select) {
    rest.addSeparatorComponents((s) => s.setDivider(true))
    rest.addActionRowComponents((row) => row.setComponents(select))
  }
  const json = { ...head, components: [...head.components, section, ...rest.toJSON().components] }
  return [{ toJSON: () => json as unknown as APIMessageTopLevelComponent }]
}

function buildCategorySelect(client: Client, selected?: string): StringSelectMenuBuilder {
  const commands = listedCommands(client)
  const categories = uniqueCategories(commands)
  return new StringSelectMenuBuilder()
    .setCustomId(SELECT_ID)
    .setPlaceholder("Choisir une catégorie...")
    .addOptions(
      {
        label: "Accueil",
        emoji: toSelectEmoji(HOME_EMOJI),
        description: "Retourner à la page d'accueil",
        value: HOME_VALUE,
      },
      ...categories.slice(0, 24).map((category) => {
        const count = commands.filter((c) => c.category === category).length
        return {
          label: categoryLabel(category),
          emoji: toSelectEmoji(categoryEmoji(category)),
          description: `${count} commande${count > 1 ? "s" : ""}`,
          value: category,
          default: category === selected,
        }
      })
    )
}

function buildHomeView(client: Client): HelpComponents {
  const commands = listedCommands(client)
  const categories = uniqueCategories(commands)
  return helpContainer(
    appEmojiHeading("pin", "Aide"),
    `> *Retrouvez toutes les commandes du bot depuis ce panneau.*\n` +
      `> *Sélectionnez une catégorie ci-dessous, ou tapez \`${client.prefix}help <commande>\` pour le détail.*`,
    `> ${appEmojiText("cog")} **Commandes disponibles :** \`${commands.length}\`\n` +
      `> ${appEmojiText("file")} **Catégories :** \`${categories.length}\``,
    null,
    buildCategorySelect(client)
  )
}

function buildCategoryView(client: Client, category: string, perms?: Readonly<PermissionsBitField> | null): HelpComponents {
  const commands = listedCommands(client).filter((c) => c.category === category)
  const locked = commands.some((c) => !canUse(c, perms))
  return helpContainer(
    appEmojiHeading(categoryEmoji(category), categoryLabel(category)),
    `> *Commandes de la catégorie **${categoryLabel(category)}**.*\n` +
      `> *Tapez \`${client.prefix}help <commande>\` pour voir l'usage détaillé.*`,
    `> ${appEmojiText("cog")} **Commandes :** \`${commands.length}\`` + (locked ? `\n> *🔒 = permission requise que vous n'avez pas*` : ""),
    commands.map((c) => commandLine(client, c, perms)).join("\n"),
    buildCategorySelect(client, category)
  )
}

function buildCommandView(client: Client, command: Command): HelpComponents {
  const lines = [
    `> ${appEmojiText("file")} **Catégorie :** \`${categoryLabel(command.category)}\``,
    `> ${appEmojiText("cog")} **Usage :** ${formatUsage(client, command)}`,
  ]
  if (command.aliases.length) lines.push(`> ${appEmojiText("loop")} **Alias :** ${command.aliases.map((a) => `\`${a}\``).join(" ")}`)
  if (command.permissions.length) {
    lines.push(`> ${appEmojiText("people")} **Permissions :** ${command.permissions.map((p) => `\`${formatPermission(p)}\``).join(" ")}`)
  }
  return helpContainer(appEmojiHeading("pin", command.name), `> *${command.description}*`, lines.join("\n"), null, buildCategorySelect(client, command.category))
}

function buildSearchView(client: Client, terms: string, matches: Command[], perms?: Readonly<PermissionsBitField> | null): HelpComponents {
  const shown = matches.slice(0, MAX_SEARCH_RESULTS)
  return helpContainer(
    appEmojiHeading("pin", "Recherche"),
    `> *Résultats pour « ${terms.slice(0, 50)} ».*`,
    `> ${appEmojiText("cog")} **Résultats :** \`${matches.length}\`` + (matches.length > shown.length ? `\n> *Seuls les ${shown.length} premiers sont affichés, affinez la recherche.*` : ""),
    shown.map((c) => commandLine(client, c, perms)).join("\n"),
    buildCategorySelect(client)
  )
}

function helpPayload(components: HelpComponents) {
  return { components, embeds: [], flags: MessageFlags.IsComponentsV2 as const, allowedMentions: { parse: [] } }
}

function isHelpAuthor(interaction: MessageComponentInteraction): boolean {
  const author = interaction.message.interactionMetadata?.user ?? interaction.message.interaction?.user
  return !author || author.id === interaction.user.id
}

export async function handleInteraction(_client: Client, _interaction: Interaction): Promise<boolean> {
  if (!_interaction.isMessageComponent()) return false
  const id = _interaction.customId
  if (id !== SELECT_ID && id !== HELP_HOME_ID && id !== HELP_CLOSE_ID) return false

  if (!isHelpAuthor(_interaction)) {
    await _interaction.reply({ content: "> *Cette aide est réservée à son auteur.*", flags: MessageFlags.Ephemeral })
    return true
  }

  if (id === HELP_CLOSE_ID) {
    await _interaction.deferUpdate()
    await _interaction.deleteReply().catch(() => undefined)
    return true
  }

  const value = _interaction.isStringSelectMenu() ? _interaction.values[0] : HOME_VALUE
  const components = value === HOME_VALUE ? buildHomeView(_client) : buildCategoryView(_client, value, _interaction.memberPermissions)
  await _interaction.update(helpPayload(components))
  return true
}

export default {
  name: "help",
  description: "Affiche l'aide et les informations sur les commandes du bot.",
  category: "utils",
  aliases: ["h", "aide"],
  permissions: [],
  usage: "[commande|alias|mot-clé]",
  slash: [
    { name: "commande", description: "Nom, alias ou mot-clé à rechercher", type: ApplicationCommandOptionType.String, required: false },
  ],
  handleInteraction,
  async execute(_client: Client, _message: Message, _args: string[]) {
    console.log(`Command help used by ${_message.author.tag} (${_message.author.id}) in the guild ${_message.guild?.name} (${_message.guild?.id}${_message.guild?.vanityURLCode ? ` / .gg/${_message.guild?.vanityURLCode}` : ""})`)

    if (_args.length) {
      const query = _args[0].toLowerCase()
      const command = listedCommands(_client).find((c) => c.name === query || c.aliases.includes(query))
      if (command) return _message.reply(helpPayload(buildCommandView(_client, command)))

      const terms = _args.join(" ").toLowerCase()
      const matches = listedCommands(_client).filter(
        (c) => c.name.includes(terms) || c.aliases.some((a) => a.includes(terms)) || c.description.toLowerCase().includes(terms)
      )
      if (matches.length === 0) {
        return _message.reply({ embeds: [buildErrorEmbed("404 Not Found", `> *Aucune commande ne correspond à \`${terms}\`.*`)] })
      }
      return _message.reply(helpPayload(buildSearchView(_client, terms, matches, _message.member?.permissions)))
    }

    await _message.reply(helpPayload(buildHomeView(_client)))
  },
}
