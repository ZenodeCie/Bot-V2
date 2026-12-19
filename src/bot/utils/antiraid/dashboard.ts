import {
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ContainerBuilder,
  MessageFlags,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  type Client,
  type Guild,
  type Interaction,
  type MessageComponentInteraction,
} from "discord.js"
import { appEmojiComponent, appEmojiText, type AppEmojiName } from "../appEmojis.js"
import formatTime from "../formatTime.js"
import {
  UI_ACCENT,
  addHeader,
  addToggleHeader,
  addToggleRow,
  stateAccent,
  uiCode,
  uiField,
  uiHeader,
  uiHint,
  uiLines,
  uiRole,
  uiSection,
  uiStatus,
  uiYesNo,
} from "../ui.js"
import parseTime from "../parseTime.js"
import {
  AntiRaid,
  MODE_LABELS,
  MODES,
  MODULE_LABELS,
  MODULES,
  PUNISHMENT_LABELS,
  PUNISHMENTS,
  type AntiRaidConfig,
  type ModuleName,
  type Punishment,
} from "./schema.js"

export const CUSTOM_ID = {
  wlUserAdd: "ar_wl_user_add",
  wlRoleAdd: "ar_wl_role_add",
  wlBotAdd: "ar_wl_bot_add",
  wlChannelAdd: "ar_wl_channel_add",
  wlUserRm: "ar_wl_user_rm",
  wlRoleRm: "ar_wl_role_rm",
  wlBotRm: "ar_wl_bot_rm",
  wlChannelRm: "ar_wl_channel_rm",
  hpToggle: "ar_hp_toggle",
  hpChannelAdd: "ar_hp_channel_add",
  hpChannelRm: "ar_hp_channel_rm",
  hpRoleAdd: "ar_hp_role_add",
  hpRoleRm: "ar_hp_role_rm",
  hpPunish: "ar_hp_punish",
  modeSel: "ar_mode_sel",
  logsFilter: "ar_logs_filter",
  logsChannel: "ar_logs_channel",
  qAdd: "ar_q_add",
  qRm: "ar_q_rm",
  qClear: "ar_q_clear",
  lockdownOn: "ar_lockdown_on",
  lockdownOff: "ar_lockdown_off",
  lockdownDur: "ar_lockdown_dur",
} as const

const COMPONENTS_V2_FLAGS = MessageFlags.IsComponentsV2

const CONTAINER_ACCENT = 0x36373e

const MODULE_EMOJIS: Record<ModuleName, AppEmojiName> = {
  spam: "file",
  mentions: "people",
  links: "pin",
  emojis: "add",
  joins: "add",
  bots: "people",
  nuke: "cancel",
  selfbots: "loop",
  badword: "cancel",
}

async function updatePanel(interaction: MessageComponentInteraction, containers: ContainerBuilder[]) {
  return interaction.update({ components: containers, flags: COMPONENTS_V2_FLAGS })
}

function logsNavId(dir: "prev" | "next", page: number, filter?: string): string {
  return `ar_logs_${dir}_${page}_${filter ?? "all"}`
}

async function requireAdmin(interaction: Interaction): Promise<boolean> {
  const member = interaction.member
  const memberPermissions =
    member && typeof member.permissions === "object" && member.permissions !== null
      ? member.permissions
      : null
  if (!member || !memberPermissions || !memberPermissions.has("Administrator")) {
    if (interaction.isRepliable()) {
      await interaction.reply({
        content: "> *Cette action nécessite la permission **Administrator**.*",
        flags: MessageFlags.Ephemeral,
      })
    }
    return false
  }
  return true
}

export function buildModuleContainer(client: Client, guild: Guild, config: AntiRaidConfig, selected: ModuleName): ContainerBuilder[] {
  const module = config.modules[selected]
  const threshold =
    module.interval > 0
      ? `${uiCode(`${module.limit} actions`)} en ${uiCode(formatTime(module.interval))}`
      : "*Comportemental (sans seuil)*"

  const container = new ContainerBuilder().setAccentColor(stateAccent(module.enabled))
  addToggleHeader(container, {
    emoji: MODULE_EMOJIS[selected],
    title: MODULE_LABELS[selected],
    subtitle: "Module anti-raid",
    enabled: module.enabled,
    customId: `ar_mod_toggle_${selected}`,
    extra: [
      uiField(null, "Seuil", threshold),
      uiField(null, "Punition", uiCode(PUNISHMENT_LABELS[module.punishment])),
      uiField(null, "Durée", module.duration > 0 ? uiCode(formatTime(module.duration)) : "*Définitif*"),
      module.maxAge > 0 && uiField(null, "Âge max du compte", uiCode(formatTime(module.maxAge))),
      module.role && uiField(null, "Rôle", uiRole(module.role)),
    ],
  })

  const punishOptions = PUNISHMENTS.map((p) => ({
    label: PUNISHMENT_LABELS[p],
    value: p,
    description: p === module.punishment ? "Punition actuelle" : undefined,
    default: p === module.punishment,
  }))
  container.addTextDisplayComponents((t) => t.setContent(uiSection("cancel", "Punition")))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`ar_mod_punish_${selected}`)
        .setPlaceholder("Changer la punition...")
        .addOptions(punishOptions)
    )
  )

  if (module.interval > 0) {
    const durations = [
      { label: "Seuil doux (×2)", value: "limit2" },
      { label: "Seuil actuel", value: "limitCurrent" },
      { label: "Seuil strict (÷2)", value: "limitHalf" },
    ]
    const intervals = [
      { label: "5 secondes", value: "5s" },
      { label: "10 secondes", value: "10s" },
      { label: "30 secondes", value: "30s" },
      { label: "1 minute", value: "1m" },
      { label: "5 minutes", value: "5m" },
    ]
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addTextDisplayComponents((t) =>
      t.setContent(uiLines(uiSection("cog", "Seuil de déclenchement"), uiHint("Limite d’actions sur un intervalle de temps")))
    )
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`ar_mod_limit_${selected}`)
          .setPlaceholder("Modifier la limite...")
          .addOptions(durations)
      )
    )
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`ar_mod_interval_${selected}`)
          .setPlaceholder("Modifier l'intervalle...")
          .addOptions(intervals)
      )
    )
  }

  if (module.duration > 0 || module.punishment === "timeout" || module.punishment === "lockdown") {
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addTextDisplayComponents((t) => t.setContent(uiSection("loop", "Durée de la punition")))
    const durationsOpts = ["5m", "10m", "30m", "1h", "6h", "24h"].map((value) => ({
      label: value,
      value,
      default: module.duration > 0 && Math.abs(module.duration - parseTime(value)!) < 1000,
    }))
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`ar_mod_duration_${selected}`)
          .setPlaceholder("Modifier la durée...")
          .addOptions(durationsOpts)
      )
    )
  }

  addModuleSpecific(container, config, selected)

  return [container]
}

function addModuleSpecific(container: ContainerBuilder, config: AntiRaidConfig, selected: ModuleName) {
  const module = config.modules[selected]

  if (selected === "mentions") {
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addTextDisplayComponents((t) => t.setContent(uiSection("people", "Options de mention")))
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId("ar_mentions_maxuser")
          .setPlaceholder("Max mentions utilisateurs / message...")
          .addOptions([2, 3, 5, 10, 15, 20].map((n) => ({ label: `${n} mentions`, value: String(n), default: module.maxUserMentions === n })))
      )
    )
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId("ar_mentions_maxrole")
          .setPlaceholder("Max mentions rôles / message...")
          .addOptions([1, 2, 3, 5, 8, 10].map((n) => ({ label: `${n} mentions`, value: String(n), default: module.maxRoleMentions === n })))
      )
    )
    addToggleRow(
      container,
      "Autoriser @everyone / @here",
      module.allowEveryone,
      "ar_mentions_everyone",
      module.allowEveryone ? "Les mentions de masse sont autorisées" : "Les mentions de masse sont bloquées"
    )
  }

  if (selected === "links") {
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addTextDisplayComponents((t) => t.setContent(uiSection("pin", "Options des liens")))
    addToggleRow(
      container,
      "Bloquer les invitations Discord",
      module.blockDiscordInvites,
      "ar_links_invites",
      module.blockDiscordInvites ? "Les liens discord.gg sont supprimés" : "Les liens discord.gg sont autorisés"
    )
    if (module.allowedDomains.length > 0) {
      container.addTextDisplayComponents((t) => t.setContent(uiField(null, "Domaines autorisés", uiCode(module.allowedDomains.length))))
      container.addActionRowComponents((row) =>
        row.setComponents(
          new StringSelectMenuBuilder()
            .setCustomId("ar_links_allowrm")
            .setPlaceholder("Retirer des domaines autorisés...")
            .addOptions(module.allowedDomains.slice(0, 25).map((d) => ({ label: d, value: d })))
            .setMinValues(1)
            .setMaxValues(Math.min(module.allowedDomains.length, 25))
        )
      )
    }
    if (module.blockedDomains.length > 0) {
      container.addTextDisplayComponents((t) => t.setContent(uiField(null, "Domaines bloqués", uiCode(module.blockedDomains.length))))
      container.addActionRowComponents((row) =>
        row.setComponents(
          new StringSelectMenuBuilder()
            .setCustomId("ar_links_blockrm")
            .setPlaceholder("Retirer des domaines bloqués...")
            .addOptions(module.blockedDomains.slice(0, 25).map((d) => ({ label: d, value: d })))
            .setMinValues(1)
            .setMaxValues(Math.min(module.blockedDomains.length, 25))
        )
      )
    }
    container.addTextDisplayComponents((t) =>
      t.setContent(uiHint("Ajoutez des domaines avec `antilinks allow <domaine>` ou `antilinks block <domaine>`"))
    )
  }

  if (selected === "nuke") {
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addTextDisplayComponents((t) => t.setContent(uiLines(uiSection("cancel", "Seuils destructifs"), uiHint("Salons, rôles puis webhooks — nombre d'actions avant sanction"))))
    const thresholdOptions = (current: number) =>
      [1, 2, 3, 4, 5, 6, 8, 10].map((n) => ({ label: `${n} action${n > 1 ? "s" : ""}`, value: String(n), default: current === n }))
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId("ar_nuke_chan")
          .setPlaceholder("Suppressions de salons...")
          .addOptions(thresholdOptions(module.channelThreshold))
      )
    )
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId("ar_nuke_role")
          .setPlaceholder("Suppressions de rôles...")
          .addOptions(thresholdOptions(module.roleThreshold))
      )
    )
    container.addActionRowComponents((row) =>
      row.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId("ar_nuke_web")
          .setPlaceholder("Créations de webhooks...")
          .addOptions(thresholdOptions(module.webhookThreshold))
      )
    )
  }

  if (selected === "badword") {
    container.addSeparatorComponents((s) => s.setDivider(true))
    container.addTextDisplayComponents((t) => t.setContent(uiSection("cancel", `Mots interdits ${uiCode(module.bannedWords.length)}`)))
    if (module.bannedWords.length > 0) {
      container.addActionRowComponents((row) =>
        row.setComponents(
          new StringSelectMenuBuilder()
            .setCustomId("ar_badword_rm")
            .setPlaceholder("Retirer des mots...")
            .addOptions(module.bannedWords.slice(0, 25).map((w) => ({ label: w, value: w })))
            .setMinValues(1)
            .setMaxValues(Math.min(module.bannedWords.length, 25))
        )
      )
    }
    container.addTextDisplayComponents((t) =>
      t.setContent(uiHint("Ajoutez des mots avec `antibadword add <mot>` ou `antibadword remove <mot>`"))
    )
  }
}

function idList(ids: string[], format: (id: string) => string, max = 10): string {
  if (ids.length === 0) return uiHint("Aucun")
  const shown = ids.slice(0, max).map((id) => `> ${format(id)}`).join("\n")
  return ids.length > max ? `${shown}\n${uiHint(`… et ${ids.length - max} autre${ids.length - max > 1 ? "s" : ""}`)}` : shown
}

function removeSelect(customId: string, placeholder: string, options: Array<{ label: string; value: string }>) {
  return new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder)
    .addOptions(options.slice(0, 25))
    .setMinValues(1)
    .setMaxValues(Math.min(options.length, 25))
}

export function buildWhitelistContainer(client: Client, guild: Guild, config: AntiRaidConfig): ContainerBuilder[] {
  const total =
    config.whitelistedUsers.length + config.whitelistedRoles.length + config.whitelistedBots.length + config.whitelistedChannels.length
  const userName = (id: string) => guild.members.cache.get(id)?.user.username ?? client.users.cache.get(id)?.username ?? id
  const container = new ContainerBuilder().setAccentColor(CONTAINER_ACCENT)
  addHeader(container, "people", "Liste blanche", `Exemptés de l'anti-raid · ${total} entrée${total > 1 ? "s" : ""}`)
  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiSection("add", `Utilisateurs ${uiCode(config.whitelistedUsers.length)}`),
        idList(config.whitelistedUsers, (id) => `<@${id}>`),
        uiSection("people", `Rôles ${uiCode(config.whitelistedRoles.length)}`),
        idList(config.whitelistedRoles, (id) => `<@&${id}>`),
        uiSection("people", `Bots ${uiCode(config.whitelistedBots.length)}`),
        idList(config.whitelistedBots, (id) => `<@${id}>`),
        uiSection("file", `Salons ${uiCode(config.whitelistedChannels.length)}`),
        idList(config.whitelistedChannels, (id) => `<#${id}>`)
      )
    )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))

  container.addTextDisplayComponents((t) => t.setContent(uiSection("add", "Ajouter")))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new UserSelectMenuBuilder().setCustomId(CUSTOM_ID.wlUserAdd).setPlaceholder("Ajouter des utilisateurs...").setMaxValues(5)
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new RoleSelectMenuBuilder().setCustomId(CUSTOM_ID.wlRoleAdd).setPlaceholder("Ajouter des rôles...").setMaxValues(5)
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new UserSelectMenuBuilder().setCustomId(CUSTOM_ID.wlBotAdd).setPlaceholder("Ajouter des bots...").setMaxValues(5)
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ChannelSelectMenuBuilder().setCustomId(CUSTOM_ID.wlChannelAdd).setPlaceholder("Ajouter des salons...").setMaxValues(5)
    )
  )

  if (total > 0) container.addTextDisplayComponents((t) => t.setContent(uiSection("cancel", "Retirer")))
  const removals: Array<[string, string, Array<{ label: string; value: string }>]> = [
    [CUSTOM_ID.wlUserRm, "Retirer des utilisateurs...", config.whitelistedUsers.map((id) => ({ label: userName(id), value: id }))],
    [CUSTOM_ID.wlRoleRm, "Retirer des rôles...", config.whitelistedRoles.map((id) => ({ label: guild.roles.cache.get(id)?.name ?? id, value: id }))],
    [CUSTOM_ID.wlBotRm, "Retirer des bots...", config.whitelistedBots.map((id) => ({ label: userName(id), value: id }))],
    [CUSTOM_ID.wlChannelRm, "Retirer des salons...", config.whitelistedChannels.map((id) => ({ label: guild.channels.cache.get(id)?.name ?? id, value: id }))],
  ]
  for (const [customId, placeholder, options] of removals) {
    if (options.length > 0) container.addActionRowComponents((row) => row.setComponents(removeSelect(customId, placeholder, options)))
  }

  return [container]
}

export function buildHoneypotContainer(client: Client, guild: Guild, config: AntiRaidConfig): ContainerBuilder[] {
  const container = new ContainerBuilder().setAccentColor(stateAccent(config.honeypot.enabled))
  addToggleHeader(container, {
    emoji: "pin",
    title: "Honeypot",
    subtitle: "Salons et rôles pièges : toute interaction déclenche une punition",
    enabled: config.honeypot.enabled,
    customId: CUSTOM_ID.hpToggle,
    extra: [uiField(null, "Punition", uiCode(PUNISHMENT_LABELS[config.honeypot.punishment]))],
  })

  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiSection("file", `Salons pièges ${uiCode(config.honeypot.channels.length)}`),
        idList(config.honeypot.channels, (id) => `<#${id}>`, 6)
      )
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ChannelSelectMenuBuilder().setCustomId(CUSTOM_ID.hpChannelAdd).setPlaceholder("Ajouter des salons pièges...").setMaxValues(5)
    )
  )
  if (config.honeypot.channels.length > 0) {
    container.addActionRowComponents((row) =>
      row.setComponents(
        removeSelect(
          CUSTOM_ID.hpChannelRm,
          "Retirer des salons pièges...",
          config.honeypot.channels.map((id) => ({ label: guild.channels.cache.get(id)?.name ?? id, value: id }))
        )
      )
    )
  }
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(uiSection("people", `Rôles pièges ${uiCode(config.honeypot.roles.length)}`), idList(config.honeypot.roles, (id) => `<@&${id}>`, 6))
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new RoleSelectMenuBuilder().setCustomId(CUSTOM_ID.hpRoleAdd).setPlaceholder("Ajouter des rôles pièges...").setMaxValues(5)
    )
  )
  if (config.honeypot.roles.length > 0) {
    container.addActionRowComponents((row) =>
      row.setComponents(
        removeSelect(
          CUSTOM_ID.hpRoleRm,
          "Retirer des rôles pièges...",
          config.honeypot.roles.map((id) => ({ label: guild.roles.cache.get(id)?.name ?? id, value: id }))
        )
      )
    )
  }
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) => t.setContent(uiSection("cancel", "Punition appliquée aux intrus")))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId(CUSTOM_ID.hpPunish)
        .setPlaceholder("Choisir la punition...")
        .addOptions(
          PUNISHMENTS.filter((p) => p !== "lockdown" && p !== "none").map((p) => ({
            label: PUNISHMENT_LABELS[p],
            value: p,
            default: p === config.honeypot.punishment,
          }))
        )
    )
  )
  return [container]
}

export function buildLogsContainer(client: Client, guild: Guild, config: AntiRaidConfig, page = 0, filter?: string): ContainerBuilder[] {
  void config
  const events = client.antiraid.getEventLog(guild.id)
  const filtered = filter ? events.filter((e) => e.type === filter) : events
  const perPage = 8
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const safePage = Math.min(Math.max(page, 0), totalPages - 1)
  const slice = filtered.slice(safePage * perPage, (safePage + 1) * perPage)

  const container = new ContainerBuilder().setAccentColor(CONTAINER_ACCENT)
  addHeader(
    container,
    "file",
    "Journal des événements",
    `${filtered.length} événement${filtered.length > 1 ? "s" : ""}${filter ? ` · filtre ${filter}` : ""}`
  )
  container.addTextDisplayComponents((t) =>
    t.setContent(
      slice.length > 0
        ? slice.map((e) => `> <t:${Math.floor(e.ts / 1000)}:R> ${uiCode(e.type)} ${e.detail ?? "…"}`).join("\n")
        : uiHint("Aucun événement enregistré")
    )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))

  const filterOptions = ["spam", "mentions", "links", "emojis", "joins", "bots", "nuke", "selfbots", "badword", "honeypot", "lockdown", "other"].map(
    (type) => ({
      label: type,
      value: type,
      default: filter === type,
    })
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new StringSelectMenuBuilder().setCustomId(CUSTOM_ID.logsFilter).setPlaceholder("Filtrer par type...").addOptions(filterOptions)
    )
  )
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ButtonBuilder()
        .setCustomId(logsNavId("prev", safePage, filter))
        .setLabel("◀ Précédent")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(safePage <= 0),
      new ButtonBuilder()
        .setCustomId("ar_logs_page_indicator")
        .setLabel(`Page ${safePage + 1}/${totalPages}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
      new ButtonBuilder()
        .setCustomId(logsNavId("next", safePage, filter))
        .setLabel("Suivant ▶")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(safePage >= totalPages - 1)
    )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) => t.setContent(uiSection("file", "Salon de journalisation")))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(CUSTOM_ID.logsChannel)
        .setPlaceholder("Choisir le salon de logs...")
        .setMaxValues(1)
    )
  )
  return [container]
}

export function buildModeContainer(client: Client, guild: Guild, config: AntiRaidConfig): ContainerBuilder[] {
  void client
  void guild
  const container = new ContainerBuilder().setAccentColor(CONTAINER_ACCENT)
  addHeader(container, "cog", "Mode automatique", "Ajuste seuils, sensibilité et agressivité des actions")
  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiField(null, "Mode actuel", uiCode(MODE_LABELS[config.mode])),
        uiHint("Les réglages personnalisés (custom) ne sont jamais écrasés")
      )
    )
  )
  const options = MODES.map((mode) => ({
    label: MODE_LABELS[mode],
    value: mode,
    description: mode === config.mode ? "Mode actuel" : undefined,
    default: mode === config.mode,
  }))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new StringSelectMenuBuilder().setCustomId(CUSTOM_ID.modeSel).setPlaceholder("Choisir un mode...").addOptions(options)
    )
  )
  return [container]
}

export function buildQuarantineContainer(client: Client, guild: Guild, config: AntiRaidConfig): ContainerBuilder[] {
  const userName = (id: string) => guild.members.cache.get(id)?.user.username ?? client.users.cache.get(id)?.username ?? id
  const container = new ContainerBuilder().setAccentColor(config.quarantine.users.length ? UI_ACCENT.warning : stateAccent(config.quarantine.enabled))
  addHeader(container, "power", "Quarantaine", "Les membres en quarantaine perdent leurs rôles et permissions")
  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiField(null, "État", uiStatus(config.quarantine.enabled)),
        uiField(null, "Rôle", config.quarantine.role ? uiRole(config.quarantine.role) : "*Auto-créé à la première utilisation*"),
        "",
        uiSection("people", `En quarantaine ${uiCode(config.quarantine.users.length)}`),
        idList(config.quarantine.users, (id) => `<@${id}>`, 8)
      )
    )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new UserSelectMenuBuilder().setCustomId(CUSTOM_ID.qAdd).setPlaceholder("Mettre des membres en quarantaine...").setMaxValues(5)
    )
  )
  if (config.quarantine.users.length > 0) {
    container.addActionRowComponents((row) =>
      row.setComponents(
        removeSelect(CUSTOM_ID.qRm, "Retirer de la quarantaine...", config.quarantine.users.map((id) => ({ label: userName(id), value: id })))
      )
    )
  }
  container.addSectionComponents((sectionBuilder) =>
    sectionBuilder
      .addTextDisplayComponents((t) => t.setContent(uiHint("Libérer tous les membres en quarantaine")))
      .setButtonAccessory((btn) =>
        btn
          .setCustomId(CUSTOM_ID.qClear)
          .setLabel("Vider")
          .setEmoji(appEmojiComponent("cancel"))
          .setStyle(ButtonStyle.Danger)
          .setDisabled(config.quarantine.users.length === 0)
      )
  )
  return [container]
}

export function buildLockdownContainer(client: Client, guild: Guild, config: AntiRaidConfig): ContainerBuilder[] {
  void client
  void guild
  const raidActive = config.raidMode && Date.now() < config.raidEndsAt
  const container = new ContainerBuilder().setAccentColor(raidActive ? UI_ACCENT.danger : CONTAINER_ACCENT)
  container.addSectionComponents((section) =>
    section
      .addTextDisplayComponents((t) =>
        t.setContent(
          uiLines(
            uiHeader("pin", "Lockdown", "Verrouillage d'urgence du serveur pendant un raid"),
            "",
            uiField(null, "État", raidActive ? `${appEmojiText("pin")} **Actif** jusqu'à <t:${Math.floor(config.raidEndsAt / 1000)}:T>` : "*Inactif*")
          )
        )
      )
      .setButtonAccessory((btn) =>
        btn
          .setCustomId(raidActive ? CUSTOM_ID.lockdownOff : CUSTOM_ID.lockdownOn)
          .setLabel(raidActive ? "Lever" : "Verrouiller")
          .setEmoji(appEmojiComponent(raidActive ? "check" : "pin"))
          .setStyle(raidActive ? ButtonStyle.Success : ButtonStyle.Danger)
      )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiSection("cog", "Effets du verrouillage"),
        uiField(null, "Slowmode global", config.lockdown.slowmode > 0 ? uiCode(formatTime(config.lockdown.slowmode)) : "*Aucun*"),
        uiField(null, "Blocage des messages", uiYesNo(config.lockdown.blockMessages)),
        uiField(null, "Blocage des arrivées", uiYesNo(config.lockdown.blockJoins))
      )
    )
  )
  container.addSeparatorComponents((s) => s.setDivider(true))
  container.addTextDisplayComponents((t) => t.setContent(uiSection("loop", "Durée du verrouillage")))
  container.addActionRowComponents((row) =>
    row.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId(CUSTOM_ID.lockdownDur)
        .setPlaceholder("Choisir la durée...")
        .addOptions(["10m", "30m", "1h", "6h", "12h", "24h"].map((value) => ({ label: value, value })))
    )
  )
  return [container]
}

export async function handleModuleInteraction(client: Client, interaction: Interaction, moduleName: ModuleName): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_")) return false

  const moduleSuffix = `_${moduleName}`
  const genericMatch = /^ar_mod_(toggle|punish|limit|interval|duration)_/.exec(customId)
  if (genericMatch && !customId.endsWith(moduleSuffix)) return false

  const specificPrefixes: Record<string, string> = {
    mentions: "ar_mentions_",
    links: "ar_links_",
    nuke: "ar_nuke_",
    badword: "ar_badword_",
  }
  const prefix = specificPrefixes[moduleName]
  if (prefix && !genericMatch && !customId.startsWith(prefix)) return false
  if (!genericMatch && !prefix) return false

  if (!(await requireAdmin(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false
  const get = async () => client.antiraid.getConfig(guild.id)
  const refresh = async () => {
    const fresh = await get()
    await updatePanel(interaction, buildModuleContainer(client, guild, fresh, moduleName))
  }

  if (genericMatch) {
    const action = genericMatch[1]
    if (action === "toggle") {
      const current = await get()
      const enabled = !current.modules[moduleName].enabled
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { [`modules.${moduleName}.enabled`]: enabled, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }

    if (action === "punish" && interaction.isStringSelectMenu()) {
      const value = interaction.values[0] as Punishment
      if (PUNISHMENTS.includes(value)) {
        let duration = (await get()).modules[moduleName].duration
        if ((value === "timeout" || value === "lockdown") && duration <= 0) duration = 600000
        if (value !== "timeout" && value !== "lockdown") duration = 0
        await AntiRaid.findOneAndUpdate(
          { guildId: guild.id },
          {
            $set: {
              [`modules.${moduleName}.punishment`]: value,
              [`modules.${moduleName}.duration`]: duration,
              mode: "custom",
            },
          },
          { upsert: true }
        )
        client.antiraid.invalidateConfig(guild.id)
        await refresh()
      }
      return true
    }

    if (action === "limit" && interaction.isStringSelectMenu()) {
      const value = interaction.values[0]
      const current = await get()
      const base = current.modules[moduleName].limit
      const next =
        value === "limit2" ? Math.max(1, Math.round(base * 2)) : value === "limitHalf" ? Math.max(1, Math.round(base / 2)) : base
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { [`modules.${moduleName}.limit`]: next, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }

    if (action === "interval" && interaction.isStringSelectMenu()) {
      const parsed = parseTime(interaction.values[0])
      if (parsed !== null) {
        await AntiRaid.findOneAndUpdate(
          { guildId: guild.id },
          { $set: { [`modules.${moduleName}.interval`]: parsed, mode: "custom" } },
          { upsert: true }
        )
        client.antiraid.invalidateConfig(guild.id)
        await refresh()
      }
      return true
    }

    if (action === "duration" && interaction.isStringSelectMenu()) {
      const parsed = parseTime(interaction.values[0])
      if (parsed !== null) {
        await AntiRaid.findOneAndUpdate(
          { guildId: guild.id },
          { $set: { [`modules.${moduleName}.duration`]: parsed, mode: "custom" } },
          { upsert: true }
        )
        client.antiraid.invalidateConfig(guild.id)
        await refresh()
      }
      return true
    }
  }

  if (moduleName === "mentions") {
    if (customId === "ar_mentions_maxuser" && interaction.isStringSelectMenu()) {
      const value = Number(interaction.values[0])
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { "modules.mentions.maxUserMentions": value, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
    if (customId === "ar_mentions_maxrole" && interaction.isStringSelectMenu()) {
      const value = Number(interaction.values[0])
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { "modules.mentions.maxRoleMentions": value, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
    if (customId === "ar_mentions_everyone") {
      const current = await get()
      const allow = !current.modules.mentions.allowEveryone
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { "modules.mentions.allowEveryone": allow, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
  }

  if (moduleName === "links") {
    if (customId === "ar_links_invites") {
      const current = await get()
      const block = !current.modules.links.blockDiscordInvites
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { "modules.links.blockDiscordInvites": block, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
    if ((customId === "ar_links_allowrm" || customId === "ar_links_blockrm") && interaction.isStringSelectMenu()) {
      const field = customId === "ar_links_allowrm" ? "modules.links.allowedDomains" : "modules.links.blockedDomains"
      await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $pullAll: { [field]: interaction.values } }, { upsert: true })
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
  }

  if (moduleName === "nuke" && interaction.isStringSelectMenu()) {
    const map: Record<string, string> = {
      ar_nuke_chan: "channelThreshold",
      ar_nuke_role: "roleThreshold",
      ar_nuke_web: "webhookThreshold",
    }
    const key = map[customId]
    if (key) {
      const value = Number(interaction.values[0])
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { [`modules.nuke.${key}`]: value, mode: "custom" } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
  }

  if (moduleName === "badword" && interaction.isStringSelectMenu() && customId === "ar_badword_rm") {
    await AntiRaid.findOneAndUpdate(
      { guildId: guild.id },
      { $pullAll: { "modules.badword.bannedWords": interaction.values } },
      { upsert: true }
    )
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  return true
}

export async function handleWhitelistInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_wl_")) return false
  if (!(await requireAdmin(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false
  const get = async () => client.antiraid.getConfig(guild.id)
  const refresh = async () => {
    const fresh = await get()
    await updatePanel(interaction, buildWhitelistContainer(client, guild, fresh))
  }

  if (interaction.isStringSelectMenu()) {
    const rm = customId.match(/^ar_wl_(user|role|bot|channel)_rm$/)
    if (rm) {
      const type = rm[1]
      const field =
        type === "user" ? "whitelistedUsers" : type === "role" ? "whitelistedRoles" : type === "bot" ? "whitelistedBots" : "whitelistedChannels"
      await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $pullAll: { [field]: interaction.values } }, { upsert: true })
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
  }

  if (interaction.isUserSelectMenu() && (customId === CUSTOM_ID.wlUserAdd || customId === CUSTOM_ID.wlBotAdd)) {
    const field = customId === CUSTOM_ID.wlUserAdd ? "whitelistedUsers" : "whitelistedBots"
    const ids = interaction.values.filter((id) => id !== client.user?.id)
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $addToSet: { [field]: { $each: ids } } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  if (interaction.isRoleSelectMenu() && customId === CUSTOM_ID.wlRoleAdd) {
    const ids = interaction.values
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $addToSet: { whitelistedRoles: { $each: ids } } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  if (interaction.isChannelSelectMenu() && customId === CUSTOM_ID.wlChannelAdd) {
    const ids = interaction.values
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $addToSet: { whitelistedChannels: { $each: ids } } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  return true
}

export async function handleHoneypotInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_hp_")) return false
  if (!(await requireAdmin(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false
  const get = async () => client.antiraid.getConfig(guild.id)
  const refresh = async () => {
    const fresh = await get()
    await updatePanel(interaction, buildHoneypotContainer(client, guild, fresh))
  }

  if (customId === CUSTOM_ID.hpToggle) {
    const current = await get()
    const enabled = !current.honeypot.enabled
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $set: { "honeypot.enabled": enabled } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  if (customId === CUSTOM_ID.hpPunish && interaction.isStringSelectMenu()) {
    const value = interaction.values[0] as Punishment
    if (PUNISHMENTS.includes(value)) {
      let duration = (await get()).honeypot.duration
      if ((value === "timeout" || value === "lockdown") && duration <= 0) duration = 600000
      if (value !== "timeout" && value !== "lockdown") duration = 0
      await AntiRaid.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { "honeypot.punishment": value, "honeypot.duration": duration } },
        { upsert: true }
      )
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
    }
    return true
  }

  if (interaction.isStringSelectMenu()) {
    const rm = customId.match(/^ar_hp_(channel|role)_rm$/)
    if (rm) {
      const field = rm[1] === "channel" ? "honeypot.channels" : "honeypot.roles"
      await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $pullAll: { [field]: interaction.values } }, { upsert: true })
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
      return true
    }
  }

  if (interaction.isChannelSelectMenu() && customId === CUSTOM_ID.hpChannelAdd) {
    const ids = interaction.values
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $addToSet: { "honeypot.channels": { $each: ids } } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  if (interaction.isRoleSelectMenu() && customId === CUSTOM_ID.hpRoleAdd) {
    const ids = interaction.values
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $addToSet: { "honeypot.roles": { $each: ids } } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  return true
}

export async function handleLogsInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_logs_")) return false
  if (!(await requireAdmin(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false
  const get = async () => client.antiraid.getConfig(guild.id)
  const refresh = async (page = 0, filter?: string) => {
    const fresh = await get()
    await updatePanel(interaction, buildLogsContainer(client, guild, fresh, page, filter))
  }
  const navMatch = /^ar_logs_(prev|next)_(\d+)_(.+)$/.exec(customId)
  if (navMatch) {
    const dir = navMatch[1]
    const current = Number(navMatch[2])
    const filter = navMatch[3] === "all" ? undefined : navMatch[3]
    const next = dir === "prev" ? Math.max(0, current - 1) : current + 1
    await refresh(next, filter)
    return true
  }

  if (customId === CUSTOM_ID.logsFilter && interaction.isStringSelectMenu()) {
    await refresh(0, interaction.values[0])
    return true
  }

  if (customId === CUSTOM_ID.logsChannel && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0]
    await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $set: { logChannel: channelId } }, { upsert: true })
    client.antiraid.invalidateConfig(guild.id)
    await refresh()
    return true
  }

  return true
}

export async function handleModeInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  if (interaction.customId !== CUSTOM_ID.modeSel) return false
  if (!(await requireAdmin(interaction))) return true
  if (!interaction.isStringSelectMenu()) return true

  const guild = interaction.guild
  if (!guild) return false
  const value = interaction.values[0]
  if (MODES.includes(value as (typeof MODES)[number])) {
    await client.antiraid.applyMode(client, guild.id, value as (typeof MODES)[number])
    const fresh = await client.antiraid.getConfig(guild.id)
    await updatePanel(interaction, buildModeContainer(client, guild, fresh))
  }
  return true
}

export async function handleQuarantineInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_q_")) return false
  if (!(await requireAdmin(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false
  const get = async () => client.antiraid.getConfig(guild.id)
  const refresh = async () => {
    const fresh = await get()
    await updatePanel(interaction, buildQuarantineContainer(client, guild, fresh))
  }

  if (customId === CUSTOM_ID.qAdd && interaction.isUserSelectMenu()) {
    for (const id of interaction.values) {
      await client.antiraid.quarantineUser(client, guild, id)
    }
    await refresh()
    return true
  }

  if (customId === CUSTOM_ID.qRm && interaction.isStringSelectMenu()) {
    for (const id of interaction.values) {
      await client.antiraid.unquarantineUser(client, guild, id)
    }
    await refresh()
    return true
  }

  if (customId === CUSTOM_ID.qClear) {
    for (const id of (await get()).quarantine.users) {
      await client.antiraid.unquarantineUser(client, guild, id)
    }
    await refresh()
    return true
  }

  return true
}

export async function handleLockdownInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_lockdown_")) return false
  if (!(await requireAdmin(interaction))) return true

  const guild = interaction.guild
  if (!guild) return false
  const config = await client.antiraid.getConfig(guild.id)
  const refresh = async () => {
    const fresh = await client.antiraid.getConfig(guild.id)
    await updatePanel(interaction, buildLockdownContainer(client, guild, fresh))
  }

  if (customId === CUSTOM_ID.lockdownOn) {
    await client.antiraid.activateRaidMode(client, config, config.raidDuration)
    await refresh()
    return true
  }
  if (customId === CUSTOM_ID.lockdownOff) {
    await client.antiraid.deactivateRaidMode(client, config)
    await refresh()
    return true
  }
  if (customId === CUSTOM_ID.lockdownDur && interaction.isStringSelectMenu()) {
    const duration = parseTime(interaction.values[0])
    if (duration !== null) {
      await AntiRaid.findOneAndUpdate({ guildId: guild.id }, { $set: { raidDuration: duration } }, { upsert: true })
      client.antiraid.invalidateConfig(guild.id)
      await refresh()
    }
    return true
  }

  return true
}

export async function handlePanelInteraction(client: Client, interaction: Interaction): Promise<boolean> {
  if (!interaction.isMessageComponent()) return false
  if (!interaction.inGuild()) return false
  const customId = interaction.customId
  if (!customId.startsWith("ar_")) return false

  const moduleMatches = MODULES.filter((name) => {
    const suffix = `_${name}`
    if (new RegExp(`^ar_mod_(toggle|punish|limit|interval|duration)_${name}$`).test(customId)) return true
    const prefixes: Record<string, string> = {
      mentions: "ar_mentions_",
      links: "ar_links_",
      nuke: "ar_nuke_",
      badword: "ar_badword_",
    }
    return prefixes[name] !== undefined && customId.startsWith(prefixes[name])
  })

  for (const name of moduleMatches) {
    if (await handleModuleInteraction(client, interaction, name)) return true
  }

  if (customId.startsWith("ar_wl_")) return handleWhitelistInteraction(client, interaction)
  if (customId.startsWith("ar_hp_")) return handleHoneypotInteraction(client, interaction)
  if (customId.startsWith("ar_logs_")) return handleLogsInteraction(client, interaction)
  if (customId === CUSTOM_ID.modeSel) return handleModeInteraction(client, interaction)
  if (customId.startsWith("ar_q_")) return handleQuarantineInteraction(client, interaction)
  if (customId.startsWith("ar_lockdown_")) return handleLockdownInteraction(client, interaction)

  return false
}
