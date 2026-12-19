import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  PermissionsBitField,
  type ChatInputCommandInteraction,
  type Client,
  type Guild,
  type InteractionReplyOptions,
  type Message,
  type RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js"
import type { Command, SlashOption } from "../types.js"

/** Standalone slash commands (not nested under a module). */
export const ROOT_SLASH_NAMES = new Set(["help", "ping", "prefix", "botinfo", "config", "say"])

export const SLASH_GROUPS: Record<string, { name: string; description: string }> = {
  antiraid: { name: "anti-raid", description: "Configuration et outils anti-raid" },
  moderation: { name: "mods", description: "Commandes de modération" },
  utils: { name: "use", description: "Utilitaires" },
  dev: { name: "dev", description: "Commandes développeur" },
  fun: { name: "fun", description: "Jeux et commandes amusantes" },
  tickets: { name: "ticket", description: "Système de tickets" },
  captcha: { name: "captcha", description: "Vérification anti-bot" },
  logs: { name: "logs", description: "Journal des événements" },
  giveaway: { name: "giveaway", description: "Giveaways" },
  levels: { name: "levels", description: "Niveaux et XP" },
  join2create: { name: "j2c", description: "Salons vocaux à la demande" },
  aeroport: { name: "aeroport", description: "Messages d'arrivée et de départ" },
  rules: { name: "rules", description: "Règlement interactif" },
  stafflist: { name: "stafflist", description: "Liste du staff" },
  informationpanel: { name: "infopanel", description: "Panneau d'informations" },
  invitations: { name: "invitations", description: "Suivi des invitations" },
  "message-horaire": { name: "time-message", description: "Messages programmés" },
  reactionroles: { name: "rr", description: "Rôles-réactions" },
}

export function slashSubcommandName(command: Command): string {
  return command.slashName ?? command.name
}

export function argsFromSlash(interaction: ChatInputCommandInteraction, options: SlashOption[] = []): string[] {
  const args: string[] = []
  for (const option of options) {
    switch (option.type) {
      case ApplicationCommandOptionType.User: {
        const user = interaction.options.getUser(option.name)
        if (user) args.push(user.id)
        break
      }
      case ApplicationCommandOptionType.Channel: {
        const channel = interaction.options.getChannel(option.name)
        if (channel) args.push(`<#${channel.id}>`)
        break
      }
      case ApplicationCommandOptionType.Role: {
        const role = interaction.options.getRole(option.name)
        if (role) args.push(role.id)
        break
      }
      case ApplicationCommandOptionType.Integer:
      case ApplicationCommandOptionType.Number: {
        const value = interaction.options.get(option.name)?.value
        if (value !== undefined && value !== null) args.push(String(value))
        break
      }
      case ApplicationCommandOptionType.Boolean: {
        const value = interaction.options.getBoolean(option.name)
        if (value !== null) args.push(value ? "on" : "off")
        break
      }
      default: {
        const value = interaction.options.getString(option.name)
        if (value) args.push(value)
      }
    }
  }
  return args
}

export function asCommandMessage(
  interaction: ChatInputCommandInteraction,
  commandName: string,
  args: string[]
): Message {
  const reply = async (options: string | InteractionReplyOptions) => {
    const payload = typeof options === "string" ? { content: options } : options
    if (interaction.replied || interaction.deferred) {
      return interaction.followUp({ ...payload, fetchReply: true })
    }
    return interaction.reply({ ...payload, fetchReply: true })
  }

  return {
    author: interaction.user,
    member: interaction.guild?.members.cache.get(interaction.user.id) ?? interaction.member,
    guild: interaction.guild,
    channel: interaction.channel,
    createdTimestamp: interaction.createdTimestamp,
    content: `${commandName} ${args.join(" ")}`.trim(),
    mentions: {
      users: { first: () => interaction.options.resolved?.users?.first() ?? null },
      channels: { first: () => interaction.options.resolved?.channels?.first() ?? null },
      roles: { first: () => interaction.options.resolved?.roles?.first() ?? null },
    },
    reply,
    slashInteraction: interaction,
  } as unknown as Message
}

/**
 * Retourne l'interaction sous-jacente lorsque `message` est le faux Message construit
 * par asCommandMessage (jamais sur un vrai Message) — permet de distinguer une
 * exécution slash d'une exécution prefix et de répondre en éphémère depuis execute.
 */
export function slashInteractionOf(message: Message): ChatInputCommandInteraction | undefined {
  return (message as Message & { slashInteraction?: ChatInputCommandInteraction }).slashInteraction
}

function toApiOption(option: SlashOption) {
  return {
    name: option.name,
    description: option.description.slice(0, 100),
    type: option.type,
    required: option.required ?? false,
    ...(option.choices ? { choices: option.choices } : {}),
    ...(option.minValue !== undefined ? { min_value: option.minValue } : {}),
    ...(option.maxValue !== undefined ? { max_value: option.maxValue } : {}),
  }
}

function permissionsPayload(commands: Command[]): string | null {
  if (!commands.length) return null
  // Commandes restreintes : masquées côté Discord pour tout le monde sauf les administrateurs ("0").
  if (commands.every((command) => command.access)) return "0"
  const serialized = commands.map((command) =>
    command.permissions.length ? String(PermissionsBitField.resolve(command.permissions)) : null
  )
  const first = serialized[0]
  if (serialized.every((value) => value === first)) return first
  return null
}

export function toSlashData(command: Command): RESTPostAPIChatInputApplicationCommandsJSONBody {
  return {
    name: command.name,
    description: command.description.slice(0, 100),
    type: ApplicationCommandType.ChatInput,
    options: (command.slash ?? []).map(toApiOption) as RESTPostAPIChatInputApplicationCommandsJSONBody["options"],
    dm_permission: false,
    default_member_permissions: permissionsPayload([command]),
  }
}

function toSubcommand(command: Command): NonNullable<RESTPostAPIChatInputApplicationCommandsJSONBody["options"]>[number] {
  return {
    type: ApplicationCommandOptionType.Subcommand,
    name: slashSubcommandName(command),
    description: command.description.slice(0, 100),
    options: (command.slash ?? []).map(toApiOption),
  } as NonNullable<RESTPostAPIChatInputApplicationCommandsJSONBody["options"]>[number]
}

function partitionCommands(commands: Command[]): { root: Command[]; grouped: Map<string, Command[]> } {
  const root: Command[] = []
  const grouped = new Map<string, Command[]>()

  for (const command of commands) {
    if (ROOT_SLASH_NAMES.has(command.name) || !SLASH_GROUPS[command.category]) {
      root.push(command)
      continue
    }
    const bucket = grouped.get(command.category) ?? []
    bucket.push(command)
    grouped.set(command.category, bucket)
  }

  return { root, grouped }
}

export function resolveSlashCommand(client: Client, interaction: ChatInputCommandInteraction): Command | undefined {
  const sub = interaction.options.getSubcommand(false)
  if (sub) {
    const grouped = [...client.commands.values()].find((command) => {
      if (ROOT_SLASH_NAMES.has(command.name)) return false
      const group = SLASH_GROUPS[command.category]
      if (!group) return false
      return groupCommandNames(group.name).includes(interaction.commandName) && slashSubcommandName(command) === sub
    })
    if (grouped) return grouped
  }
  return client.commands.get(interaction.commandName)
}

/** Discord limite un groupe à 25 sous-commandes : au-delà on crée `/groupe-2`, `/groupe-3`… */
const MAX_SUBCOMMANDS = 25
const MAX_GROUP_CHUNKS = 4

function chunkSubcommands(commands: Command[]): Command[][] {
  const chunks: Command[][] = []
  for (let i = 0; i < commands.length && chunks.length < MAX_GROUP_CHUNKS; i += MAX_SUBCOMMANDS) {
    chunks.push(commands.slice(i, i + MAX_SUBCOMMANDS))
  }
  if (commands.length > MAX_SUBCOMMANDS * MAX_GROUP_CHUNKS) {
    console.warn(`Slash group has ${commands.length} subcommands — extra commands skipped`)
  }
  return chunks
}

function groupChunkName(name: string, index: number): string {
  return index === 0 ? name : `${name}-${index + 1}`
}

function groupCommandNames(name: string): string[] {
  return Array.from({ length: MAX_GROUP_CHUNKS }, (_, index) => groupChunkName(name, index))
}

export function buildSlashBody(commands: Command[]): RESTPostAPIChatInputApplicationCommandsJSONBody[] {
  const eligible = commands.filter((command) => command.slashRegister !== false)
  const { root, grouped } = partitionCommands(eligible)
  const body: RESTPostAPIChatInputApplicationCommandsJSONBody[] = root.map(toSlashData)

  for (const [category, bucket] of grouped) {
    const group = SLASH_GROUPS[category]
    if (!group) continue
    const sorted = [...bucket].sort((a, b) => slashSubcommandName(a).localeCompare(slashSubcommandName(b)))
    const chunks = chunkSubcommands(sorted)
    chunks.forEach((chunk, index) => {
      body.push({
        name: groupChunkName(group.name, index),
        description: (chunks.length > 1 ? `${group.description} (${index + 1}/${chunks.length})` : group.description).slice(0, 100),
        type: ApplicationCommandType.ChatInput,
        options: chunk.map(toSubcommand),
        dm_permission: false,
        default_member_permissions: permissionsPayload(chunk),
      })
    })
  }

  return [...body, ...buildUserContextBody(commands)]
}

/** Commandes du clic droit sur un membre, reliées à des commandes existantes (qui reçoivent l'ID en argument). */
export const USER_CONTEXT_COMMANDS: ReadonlyArray<{ name: string; command: string }> = [
  { name: "Infos du membre", command: "userinfo" },
  { name: "Fiche de modération", command: "modview" },
  { name: "Avatar", command: "avatar" },
]

function buildUserContextBody(commands: Command[]): RESTPostAPIChatInputApplicationCommandsJSONBody[] {
  return USER_CONTEXT_COMMANDS.flatMap(({ name, command }) => {
    const target = commands.find((c) => c.name === command)
    if (!target) return []
    return [
      {
        name,
        type: ApplicationCommandType.User,
        dm_permission: false,
        default_member_permissions: permissionsPayload([target]),
      } as unknown as RESTPostAPIChatInputApplicationCommandsJSONBody,
    ]
  })
}

export async function registerGuildSlashCommands(client: Client, guild: Guild): Promise<void> {
  await guild.commands.set(buildSlashBody([...client.commands.values()]))
}

export async function registerSlashCommands(client: Client): Promise<void> {
  if (!client.application) return
  const body = buildSlashBody([...client.commands.values()])
  // Guild-only: global + guild registration makes Discord show every command twice.
  await client.application.commands.set([])
  for (const guild of client.guilds.cache.values()) {
    await guild.commands.set(body)
  }
  console.log(`Slash commands registered (${body.length}) on ${client.guilds.cache.size} guild(s)`)
}
