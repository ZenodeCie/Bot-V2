import {
  ActionRowBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  ModalBuilder,
  RoleSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Guild,
  type Interaction,
  type MessageComponentInteraction,
  type ModalSubmitInteraction,
} from "discord.js"
import buildErrorEmbed from "../../errorEmbed.js"
import formatTime from "../../formatTime.js"
import parseTime from "../../parseTime.js"
import { PartnershipConfig, getConfig as getPartnershipConfig } from "../../partnership/schema.js"
import { requireAdministrator } from "../access.js"
import { appendBackButton, configUpdatePayload, COMPONENTS_V2_FLAGS } from "../components.js"
import {
  CFG_BACK,
  CFG_PART_ANNOUNCE_CHANNEL,
  CFG_PART_COOLDOWN_BTN,
  CFG_PART_COOLDOWN_MODAL,
  CFG_PART_MINMEMBERS_BTN,
  CFG_PART_MINMEMBERS_MODAL,
  CFG_PART_REVIEW_CHANNEL,
  CFG_PART_ROLE,
  CFG_PART_TOGGLE,
} from "../constants.js"
import { addEditRow, addToggleHeader, stateAccent, uiChannel, uiCode, uiField, uiLines, uiRole, uiSection } from "../../ui.js"

export async function buildPartenariatContainer(_client: Client, guild: Guild): Promise<ContainerBuilder[]> {
  const cfg = await getPartnershipConfig(guild.id)
  const container = new ContainerBuilder().setAccentColor(stateAccent(cfg.enabled))
  addToggleHeader(container, {
    emoji: "people",
    title: "Partenariat",
    subtitle: "Demandes soumises par les membres, validées par le staff",
    enabled: cfg.enabled,
    customId: CFG_PART_TOGGLE,
  })

  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiSection("file", "Salons"),
        uiField(null, "Validation (staff)", uiChannel(cfg.reviewChannel)),
        uiField(null, "Annonce (public)", uiChannel(cfg.announceChannel))
      )
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(CFG_PART_REVIEW_CHANNEL)
        .setPlaceholder("Salon de validation (staff)...")
        .setMaxValues(1)
        .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(CFG_PART_ANNOUNCE_CHANNEL)
        .setPlaceholder("Salon d'annonce (public)...")
        .setMaxValues(1)
        .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
  )

  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) =>
    t.setContent(uiLines(uiSection("people", "Rôle partenaire"), uiField(null, "Actuel", uiRole(cfg.partnerRole))))
  )
  container.addActionRowComponents((row) =>
    row.setComponents(new RoleSelectMenuBuilder().setCustomId(CFG_PART_ROLE).setPlaceholder("Choisir un rôle...").setMaxValues(1))
  )

  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) => t.setContent(uiSection("settings", "Conditions")))
  addEditRow(
    container,
    uiLines(
      uiField(null, "Cooldown entre deux demandes", cfg.cooldown > 0 ? uiCode(formatTime(cfg.cooldown)) : "*Aucun*")
    ),
    CFG_PART_COOLDOWN_BTN
  )
  addEditRow(
    container,
    uiField(null, "Membres minimum requis", cfg.minMembers > 0 ? uiCode(cfg.minMembers) : "*Aucun*"),
    CFG_PART_MINMEMBERS_BTN
  )

  return [container]
}

function buildCooldownModal(current: number): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(CFG_PART_COOLDOWN_MODAL)
    .setTitle("Cooldown entre deux demandes")
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("cooldown")
          .setLabel("Durée (ex: 24h, 30m, none)")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(16)
          .setValue(current > 0 ? formatTime(current) : "none")
      )
    )
}

function buildMinMembersModal(current: number): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(CFG_PART_MINMEMBERS_MODAL)
    .setTitle("Membres minimum requis")
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("minmembers")
          .setLabel("Nombre de membres (0 = désactivé)")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(6)
          .setValue(String(current))
      )
    )
}

async function refresh(interaction: MessageComponentInteraction, client: Client, guild: Guild) {
  const panels = await buildPartenariatContainer(client, guild)
  await interaction.update(configUpdatePayload(appendBackButton(panels, CFG_BACK)))
}

export async function handlePartenariatPanelInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (interaction.isModalSubmit()) {
    if (interaction.customId === CFG_PART_COOLDOWN_MODAL) return handleCooldownModal(interaction)
    if (interaction.customId === CFG_PART_MINMEMBERS_MODAL) return handleMinMembersModal(interaction)
    return false
  }

  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false

  const ids = [
    CFG_PART_TOGGLE,
    CFG_PART_REVIEW_CHANNEL,
    CFG_PART_ANNOUNCE_CHANNEL,
    CFG_PART_ROLE,
    CFG_PART_COOLDOWN_BTN,
    CFG_PART_MINMEMBERS_BTN,
  ]
  if (!ids.includes(interaction.customId)) return false
  if (!(await requireAdministrator(interaction))) return true

  const guild = interaction.guild!

  if (interaction.customId === CFG_PART_TOGGLE) {
    const cfg = await getPartnershipConfig(guild.id)
    await PartnershipConfig.findOneAndUpdate({ guildId: guild.id }, { enabled: !cfg.enabled }, { upsert: true })
    await refresh(interaction, client, guild)
    return true
  }

  if (interaction.customId === CFG_PART_REVIEW_CHANNEL && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0] ?? null
    await PartnershipConfig.findOneAndUpdate({ guildId: guild.id }, { reviewChannel: channelId }, { upsert: true })
    await refresh(interaction, client, guild)
    return true
  }

  if (interaction.customId === CFG_PART_ANNOUNCE_CHANNEL && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0] ?? null
    await PartnershipConfig.findOneAndUpdate({ guildId: guild.id }, { announceChannel: channelId }, { upsert: true })
    await refresh(interaction, client, guild)
    return true
  }

  if (interaction.customId === CFG_PART_ROLE && interaction.isRoleSelectMenu()) {
    const roleId = interaction.values[0] ?? null
    await PartnershipConfig.findOneAndUpdate({ guildId: guild.id }, { partnerRole: roleId }, { upsert: true })
    await refresh(interaction, client, guild)
    return true
  }

  if (interaction.customId === CFG_PART_COOLDOWN_BTN) {
    const cfg = await getPartnershipConfig(guild.id)
    await interaction.showModal(buildCooldownModal(cfg.cooldown))
    return true
  }

  if (interaction.customId === CFG_PART_MINMEMBERS_BTN) {
    const cfg = await getPartnershipConfig(guild.id)
    await interaction.showModal(buildMinMembersModal(cfg.minMembers))
    return true
  }

  return false
}

async function handleCooldownModal(interaction: ModalSubmitInteraction): Promise<boolean> {
  if (!interaction.inGuild()) return false
  if (!(await requireAdministrator(interaction))) return true

  const raw = interaction.fields.getTextInputValue("cooldown").trim().toLowerCase()
  const ms = raw === "none" || raw === "0" ? 0 : parseTime(raw)
  if (ms === null) {
    await interaction.reply({
      embeds: [buildErrorEmbed("400 Bad Request", "> *Durée invalide. Exemple : `24h`, `30m`, `none`.*")],
      flags: ["Ephemeral"],
    })
    return true
  }

  await PartnershipConfig.findOneAndUpdate({ guildId: interaction.guildId! }, { cooldown: ms }, { upsert: true })
  const guild = interaction.guild!
  const panels = await buildPartenariatContainer(interaction.client, guild)
  if (!interaction.isFromMessage()) return true
  await interaction.update(configUpdatePayload(appendBackButton(panels, CFG_BACK)))
  return true
}

async function handleMinMembersModal(interaction: ModalSubmitInteraction): Promise<boolean> {
  if (!interaction.inGuild()) return false
  if (!(await requireAdministrator(interaction))) return true

  const raw = interaction.fields.getTextInputValue("minmembers").trim()
  const min = Number(raw)
  if (!Number.isFinite(min) || min < 0) {
    await interaction.reply({
      embeds: [buildErrorEmbed("400 Bad Request", "> *Valeur invalide. Exemple : `50`.*")],
      flags: ["Ephemeral"],
    })
    return true
  }

  await PartnershipConfig.findOneAndUpdate({ guildId: interaction.guildId! }, { minMembers: Math.floor(min) }, { upsert: true })
  const guild = interaction.guild!
  const panels = await buildPartenariatContainer(interaction.client, guild)
  if (!interaction.isFromMessage()) return true
  await interaction.update(configUpdatePayload(appendBackButton(panels, CFG_BACK)))
  return true
}

export { COMPONENTS_V2_FLAGS }
