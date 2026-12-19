import type { Client, Interaction, Message, User } from "discord.js"
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  EmbedBuilder,
  StringSelectMenuBuilder,
  type PermissionsBitField,
} from "discord.js"
import type { Command } from "../../types.js"
import { colors } from "../../config.js"
import buildErrorEmbed from "../../utils/errorEmbed.js"
import {
  appEmoji,
  appEmojiOrFallback,
  appEmojiText,
  type AppEmojiName,
} from "../../utils/appEmojis.js"
import { uiCode, uiField, uiHeader, uiHint, uiLines, uiSection } from "../../utils/ui.js"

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

function buildHomeEmbed(client: Client, author: User): EmbedBuilder {
  const commands = [...client.commands.values()]
  const categories = uniqueCategories(commands)
  const categoryList = categories
    .map((category) => {
      const count = commands.filter((c) => c.category === category).length
      return `> ${appEmojiText(categoryEmoji(category))} **${categoryLabel(category)}** · ${uiCode(count)}`
    })
    .join("\n")

  return new EmbedBuilder()
    .setTitle(" ")
    .setDescription(
      uiLines(
        uiHeader("pin", "Aide", `${commands.length} commandes réparties en ${categories.length} catégories`),
        "",
        uiSection("file", "Catégories"),
        categoryList,
        "",
        uiHint(`Choisissez une catégorie dans le menu, ou tapez ${client.prefix}help <commande> pour le détail`)
      )
    )
    .setFooter({ text: author.tag, iconURL: author.displayAvatarURL() })
    .setColor(colors.prime ?? "#5865f2")
}

/** Vrai si l'utilisateur possède toutes les permissions requises par la commande. */
function canUse(command: Command, perms: Readonly<PermissionsBitField> | null | undefined): boolean {
  if (!command.permissions.length) return true
  return Boolean(perms?.has(command.permissions))
}

function commandLine(client: Client, c: Command, perms?: Readonly<PermissionsBitField> | null): string {
  const lock = canUse(c, perms) ? "" : " 🔒"
  return uiLines(`> ${uiCode(`${client.prefix}${c.name}`)}${lock} — ${c.description}`, c.aliases.length > 0 && uiHint(`Alias : ${c.aliases.join(", ")}`))
}

function buildCategoryEmbed(client: Client, category: string, perms?: Readonly<PermissionsBitField> | null): EmbedBuilder {
  const commands = [...client.commands.values()].filter((c) => c.category === category)

  const list = uiLines(
    commands.map((c) => commandLine(client, c, perms)).join("\n"),
    commands.some((c) => !canUse(c, perms)) && `\n${uiHint("🔒 = permission requise que vous n'avez pas")}`
  )

  return new EmbedBuilder()
    .setTitle(" ")
    .setDescription(
      uiLines(
        uiHeader(categoryEmoji(category), categoryLabel(category), `${commands.length} commande${commands.length > 1 ? "s" : ""}`),
        "",
        list
      )
    )
    .setColor(colors.prime ?? "#5865f2")
}

function buildCommandEmbed(client: Client, command: Command): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(" ")
    .setDescription(
      uiLines(
        uiHeader("pin", command.name, command.description),
        "",
        uiField(null, "Catégorie", uiCode(categoryLabel(command.category))),
        uiField(null, "Usage", formatUsage(client, command)),
        command.aliases.length > 0 && uiField(null, "Alias", command.aliases.map((alias) => uiCode(alias)).join(" ")),
        command.permissions.length > 0 && uiField(null, "Permissions", command.permissions.map((p) => uiCode(formatPermission(p))).join(" "))
      )
    )
    .setColor(colors.prime ?? "#5865f2")
}

function buildCategorySelect(client: Client): ActionRowBuilder<StringSelectMenuBuilder> {
  const commands = [...client.commands.values()]
  const categories = uniqueCategories(commands)

  const select = new StringSelectMenuBuilder()
    .setCustomId(SELECT_ID)
    .setPlaceholder("Sélectionnez une catégorie...")
    .addOptions(
      {
        label: "Accueil",
        emoji: toSelectEmoji(HOME_EMOJI),
        description: "Retourner à la page d'accueil",
        value: HOME_VALUE,
      },
      ...categories.map((category) => {
        const count = commands.filter((c) => c.category === category).length
        return {
          label: categoryLabel(category),
          emoji: toSelectEmoji(categoryEmoji(category)),
          description: `${count} commande${count > 1 ? "s" : ""}`,
          value: category,
        }
      })
    )

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)
}

export async function handleInteraction(_client: Client, _interaction: Interaction): Promise<boolean> {
  if (!_interaction.isStringSelectMenu()) return false
  if (_interaction.customId !== SELECT_ID) return false

  const author = _interaction.message?.interaction?.user
  if (author && _interaction.user.id !== author.id) {
    await _interaction.reply({
      content: "> *Cette aide est réservée à son auteur.*",
      ephemeral: true,
    })
    return true
  }

  const value = _interaction.values[0]
  const embed = value === HOME_VALUE ? buildHomeEmbed(_client, _interaction.user) : buildCategoryEmbed(_client, value, _interaction.memberPermissions)
  await _interaction.update({ embeds: [embed] })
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
      const command =
        _client.commands.get(query) ??
        _client.commands.find((c) => c.aliases.includes(query))

      if (!command) {
        const terms = _args.join(" ").toLowerCase()
        const matches = [..._client.commands.values()].filter(
          (c) => c.name.includes(terms) || c.aliases.some((a) => a.includes(terms)) || c.description.toLowerCase().includes(terms)
        )
        if (matches.length === 0) {
          return _message.reply({
            embeds: [buildErrorEmbed("404 Not Found", `> *Aucune commande ne correspond à \`${terms}\`.*`)],
          })
        }
        const shown = matches.slice(0, MAX_SEARCH_RESULTS)
        return _message.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle(" ")
              .setDescription(
                uiLines(
                  uiHeader("pin", "Recherche", `${matches.length} résultat${matches.length > 1 ? "s" : ""} pour « ${terms.slice(0, 50)} »`),
                  "",
                  shown.map((c) => commandLine(_client, c, _message.member?.permissions)).join("\n"),
                  matches.length > shown.length && uiHint(`… et ${matches.length - shown.length} autres, affinez la recherche`)
                )
              )
              .setColor(colors.prime ?? "#5865f2"),
          ],
        })
      }
      return _message.reply({ embeds: [buildCommandEmbed(_client, command)] })
    }

    const row = buildCategorySelect(_client)
    await _message.reply({ embeds: [buildHomeEmbed(_client, _message.author)], components: [row] })
  },
}
