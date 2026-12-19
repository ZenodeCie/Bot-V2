import {
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  EmbedBuilder,
  MessageFlags,
  StringSelectMenuBuilder,
  type Client,
  type Guild,
  type Interaction,
  type MessageComponentInteraction,
} from "discord.js"
import { colors } from "../../config.js"
import { appEmojiComponent, appEmojiHeading, type AppEmojiName } from "../appEmojis.js"
import {
  EVENT_HINTS,
  EVENT_KEYS,
  EVENT_LABELS,
  getConfig,
  updateConfig,
  type EventKey,
  type LogsConfig,
} from "./schema.js"
import {
  addClearRow,
  addToggleHeader,
  addToggleRow,
  stateAccent,
  uiChannel,
  uiCode,
  uiField,
  uiHint,
  uiLines,
  uiProgress,
  uiSection,
} from "../ui.js"

export const COMPONENTS_V2_FLAGS = MessageFlags.IsComponentsV2

export function buildLogsEmbed(
  name: AppEmojiName,
  title: string,
  desc: string,
  color: `#${string}` | null = colors.prime
): EmbedBuilder {
  const embed = new EmbedBuilder().setTitle(" ").setDescription(`${appEmojiHeading(name, title)}\n${desc}`)
  if (color) embed.setColor(color)
  return embed
}

async function requireManageGuild(interaction: Interaction): Promise<boolean> {
  const member = interaction.member
  const memberPermissions =
    member && typeof member.permissions === "object" && member.permissions !== null ? member.permissions : null
  if (!member || !memberPermissions || !memberPermissions.has("ManageGuild")) {
    if (interaction.isRepliable()) {
      await interaction.reply({
        content: "> *Cette action nécessite la permission **Gérer le serveur**.*",
        flags: MessageFlags.Ephemeral,
      })
    }
    return false
  }
  return true
}

function eventSummary(config: LogsConfig): string {
  const enabled = EVENT_KEYS.filter((key) => config.events[key])
  if (enabled.length === 0) return "*Aucune*"
  if (enabled.length === EVENT_KEYS.length) return "*Toutes*"
  return enabled.map((key) => EVENT_LABELS[key]).join(", ")
}

export function buildGuildLogsContainer(_client: Client, _guild: Guild, config: LogsConfig): ContainerBuilder[] {
  const enabledCount = EVENT_KEYS.filter((key) => config.events[key]).length
  const container = new ContainerBuilder().setAccentColor(stateAccent(config.enabled))
  addToggleHeader(container, {
    emoji: "file",
    title: "Logs",
    subtitle: "Journal des événements du serveur dans un salon dédié",
    enabled: config.enabled,
    customId: "lg_toggle",
  })
  container.addTextDisplayComponents((t) =>
    t.setContent(uiLines(uiSection("file", "Salon de logs"), uiField(null, "Actuel", uiChannel(config.channelId))))
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("lg_channel")
        .setPlaceholder("Choisir le salon...")
        .setMaxValues(1)
        .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
  )
  addClearRow(container, "Retirer le salon configuré", "lg_channel_clear", !config.channelId)
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiSection("cog", "Catégories journalisées"),
        uiField(null, "Couverture", uiProgress(enabledCount, EVENT_KEYS.length)),
        uiHint(eventSummary(config))
      )
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId("lg_events")
        .setPlaceholder("Sélectionner les catégories...")
        .setMinValues(0)
        .setMaxValues(EVENT_KEYS.length)
        .addOptions(
          EVENT_KEYS.map((key) => ({
            label: EVENT_LABELS[key],
            description: EVENT_HINTS[key].slice(0, 100),
            value: key,
            default: config.events[key],
          }))
        )
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ButtonBuilder()
        .setCustomId("lg_all_on")
        .setLabel("Tout activer")
        .setEmoji(appEmojiComponent("check"))
        .setStyle(ButtonStyle.Success)
        .setDisabled(enabledCount === EVENT_KEYS.length),
      new ButtonBuilder()
        .setCustomId("lg_all_off")
        .setLabel("Tout désactiver")
        .setEmoji(appEmojiComponent("cancel"))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(enabledCount === 0)
    )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) => t.setContent(uiSection("settings", "Filtres")))
  addToggleRow(
    container,
    "Ignorer les bots",
    config.ignoreBots,
    "lg_bots",
    config.ignoreBots ? "Les actions des bots ne sont pas journalisées" : "Les actions des bots sont journalisées"
  )
  container.addTextDisplayComponents((t) =>
    t.setContent(uiField(null, "Salons ignorés", config.ignoredChannels.length ? uiCode(config.ignoredChannels.length) : "*Aucun*"))
  )
  container.addActionRowComponents((row) => {
    const select = new ChannelSelectMenuBuilder()
      .setCustomId("lg_ignore")
      .setPlaceholder("Salons à ignorer...")
      .setMinValues(0)
      .setMaxValues(25)
    if (config.ignoredChannels.length) select.setDefaultChannels(config.ignoredChannels.slice(0, 25))
    return row.setComponents(select)
  })
  addClearRow(container, "Vider la liste des salons ignorés", "lg_ignore_clear", config.ignoredChannels.length === 0)
  return [container]
}

async function refreshPanel(
  client: Client,
  interaction: MessageComponentInteraction,
  guild: Guild
): Promise<void> {
  const config = await getConfig(guild.id)
  await interaction.update({
    components: buildGuildLogsContainer(client, guild, config),
    flags: COMPONENTS_V2_FLAGS,
  })
}

function eventsUpdate(keys: Iterable<EventKey>, enabled: boolean): Record<string, unknown> {
  const events = Object.fromEntries(EVENT_KEYS.map((key) => [key, enabled])) as Record<EventKey, boolean>
  for (const key of keys) events[key] = enabled
  return { events }
}

export async function handleGuildLogsInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  const customId = interaction.customId
  if (!customId.startsWith("lg_")) return false
  if (!interaction.inGuild()) return false
  if (!(await requireManageGuild(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false

  if (customId === "lg_toggle") {
    const config = await getConfig(guild.id)
    await updateConfig(guild.id, { $set: { enabled: !config.enabled } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_channel_clear") {
    await updateConfig(guild.id, { $set: { channelId: null } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_channel" && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0]
    const channel = guild.channels.cache.get(channelId)
    if (!channel || !channel.isTextBased() || channel.isDMBased()) {
      await interaction.reply({ content: "> *Le salon doit être un salon textuel du serveur.*", flags: MessageFlags.Ephemeral })
      return true
    }
    await updateConfig(guild.id, { $set: { channelId } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_events" && interaction.isStringSelectMenu()) {
    const selected = new Set(interaction.values)
    const events = Object.fromEntries(EVENT_KEYS.map((key) => [key, selected.has(key)]))
    await updateConfig(guild.id, { $set: { events } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_all_on") {
    await updateConfig(guild.id, { $set: eventsUpdate(EVENT_KEYS, true) })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_all_off") {
    await updateConfig(guild.id, { $set: eventsUpdate(EVENT_KEYS, false) })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_bots") {
    const config = await getConfig(guild.id)
    await updateConfig(guild.id, { $set: { ignoreBots: !config.ignoreBots } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_ignore" && interaction.isChannelSelectMenu()) {
    await updateConfig(guild.id, { $set: { ignoredChannels: interaction.values.slice(0, 25) } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  if (customId === "lg_ignore_clear") {
    await updateConfig(guild.id, { $set: { ignoredChannels: [] } })
    await refreshPanel(client, interaction, guild)
    return true
  }

  return false
}
