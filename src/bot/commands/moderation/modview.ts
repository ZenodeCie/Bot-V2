import { randomUUID } from "node:crypto"
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Guild,
  type Interaction,
  type Message,
} from "discord.js"
import { UI_ACCENT, uiCode, uiField, uiHeader, uiHint, uiLines, uiQuote, uiSection } from "../../utils/ui.js"
import formatTime from "../../utils/formatTime.js"
import parseTime from "../../utils/parseTime.js"
import {
  ACTION_PERMISSIONS,
  ACTION_REQUIRES_DURATION,
  CARD_ACTION_LABELS,
  CARD_ACTIONS,
  applyPunishment,
  validateCardDuration,
  type CardAction,
} from "../../utils/moderation/apply.js"
import { logModEvent, type CaseActor, type CaseTarget } from "../../utils/moderation/cases.js"
import { formatDate, logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { getUserNote, setUserNote } from "../../utils/moderation/notes.js"
import { ACTION_EMOJIS, ACTION_LABELS, ModCase, STATUS_LABELS, type ModCaseDoc } from "../../utils/moderation/schema.js"
import {
  appEmojiOrFallback,
  appEmojiText,
  type AppEmojiName,
} from "../../utils/appEmojis.js"

const PER_PAGE = 3

const CARD_COLOR = 0x2b2d31

const SELECT_EMOJIS: Record<CardAction, AppEmojiName> = {
  WARN: "cancel",
  KICK: "cancel",
  BAN: "cancel",
  TIMEOUT: "loop",
  MUTE: "cancel",
  TEMPBAN: "loop",
  TEMPMUTE: "loop",
}

const STATUS_LABELS_MAP: Record<string, string> = {
  online: "En ligne",
  idle: "Inactif",
  dnd: "Ne pas déranger",
  offline: "Hors ligne",
}

const STATUS_EMOJIS: Record<string, AppEmojiName> = {
  online: "check",
  idle: "loop",
  dnd: "cancel",
  offline: "file",
}

interface PendingSanction {
  guildId: string
  targetId: string
  requesterId: string
  action: CardAction
  reason: string
  duration: number | null
}

interface CardRef {
  channelId: string
  messageId: string
  requesterId: string
}

const pendingSanctions = new Map<string, PendingSanction>()
const cardRefs = new Map<string, CardRef>()

function buildSanctionLines(cases: ModCaseDoc[]): string {
  return cases
    .map((c) =>
      uiLines(
        `> ${appEmojiText(ACTION_EMOJIS[c.action])} ${uiCode(c.caseIdFormatted)} **${ACTION_LABELS[c.action]}** · ${STATUS_LABELS[c.status]}${c.duration ? ` · ${formatTime(c.duration)}` : ""}`,
        uiField(null, "Raison", c.reason),
        uiHint(`Par ${c.moderatorUsername} · ${formatDate(c.startedAt)} · <t:${Math.floor(c.startedAt / 1000)}:R>`)
      )
    )
    .join("\n\n")
}

async function renderCard(
  client: Client,
  guildId: string,
  targetId: string,
  requesterId: string,
  page: number
): Promise<{ embeds: EmbedBuilder[]; components: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[]; totalPages: number }> {
  const guild: Guild | null = client.guilds.cache.get(guildId) ?? null
  const member = guild ? await guild.members.fetch(targetId).catch(() => null) : null
  const user = member?.user ?? (await client.users.fetch(targetId).catch(() => null))

  const note = await getUserNote(guildId, targetId)
  const all = await ModCase.find({ guildId, userId: targetId }).sort({ caseId: -1 }).lean()
  const totalPages = Math.max(1, Math.ceil(all.length / PER_PAGE))
  const safe = Math.min(page, totalPages - 1)
  const slice = all.slice(safe * PER_PAGE, (safe + 1) * PER_PAGE)

  const statusRaw = member?.presence?.status ?? "offline"
  const status = STATUS_LABELS_MAP[statusRaw] ?? "Hors ligne"
  const statusEmoji = appEmojiText(STATUS_EMOJIS[statusRaw] ?? "cancel")

  const joinedTs = member?.joinedTimestamp ? Math.floor(member.joinedTimestamp / 1000) : null
  const createdTs = user ? Math.floor(user.createdTimestamp / 1000) : null

  const topRole = member ? (member.roles.highest.id === member.guild.id ? "@everyone" : member.roles.highest.toString()) : "—"
  const description = uiLines(
    uiHeader("people", "Fiche de modération", `<@${targetId}> · ${user?.username ?? targetId}${user?.bot ? " · BOT" : ""}`),
    "",
    uiField(null, "Surnom", member?.nickname ?? "—"),
    uiField(null, "Statut", `${statusEmoji} ${status}`),
    uiField(null, "Rôle principal", topRole),
    uiField(null, "Compte créé", createdTs ? `<t:${createdTs}:d> · <t:${createdTs}:R>` : "—"),
    uiField(null, "Arrivée", joinedTs ? `<t:${joinedTs}:d> · <t:${joinedTs}:R>` : "*Pas sur le serveur*"),
    "",
    uiSection("file", "Note interne"),
    `> ${note ? note.content : "*Aucune note définie.*"}`,
    note && uiHint(`Écrite par ${note.authorName} · modifiée par ${note.lastEditorName} <t:${Math.floor(note.updatedAt / 1000)}:R>`),
    "",
    uiSection("cancel", `Sanctions ${uiCode(all.length)}`),
    slice.length ? buildSanctionLines(slice) : uiHint("Aucune sanction enregistrée"),
    "",
    uiHint(`Page ${safe + 1}/${totalPages}`)
  )

  const embed = new EmbedBuilder()
    .setTitle(" ")
    .setDescription(description)
    .setColor(CARD_COLOR)
    .setThumbnail(user?.displayAvatarURL() ?? null)
    .setFooter({ text: guild ? guild.name : "Fiche de modération" })

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`modcard_note_${guildId}_${targetId}_${requesterId}`)
      .setLabel("Note")
      .setEmoji(appEmojiOrFallback("cog"))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`modcard_nav_${guildId}_${targetId}_${requesterId}_${safe}_prev`)
      .setLabel("◀ Précédent")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safe <= 0),
    new ButtonBuilder()
      .setCustomId(`modcard_nav_${guildId}_${targetId}_${requesterId}_${safe}_next`)
      .setLabel("Suivant ▶")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safe >= totalPages - 1)
  )

  const select = new StringSelectMenuBuilder()
    .setCustomId(`modcard_punish_${guildId}_${targetId}_${requesterId}`)
    .setPlaceholder("Sanctionner l'utilisateur...")
    .addOptions(
      CARD_ACTIONS.map((action) => ({
        label: CARD_ACTION_LABELS[action],
        description: ACTION_REQUIRES_DURATION[action] ? "Nécessite une durée" : "Sans durée",
        emoji: appEmojiOrFallback(SELECT_EMOJIS[action]),
        value: action,
      }))
    )

  return {
    embeds: [embed],
    components: [row, new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
    totalPages,
  }
}

async function updateCardMessage(
  client: Client,
  guildId: string,
  targetId: string,
  requesterId: string,
  page: number
): Promise<boolean> {
  const ref = cardRefs.get(`${guildId}:${targetId}`)
  if (!ref) return false
  const channel = client.channels.cache.get(ref.channelId)
  if (!channel || !channel.isTextBased()) return false
  const message = await channel.messages.fetch(ref.messageId).catch(() => null)
  if (!message) return false
  const { embeds, components } = await renderCard(client, guildId, targetId, requesterId, page)
  await message.edit({ embeds, components })
  return true
}

function buildNoteModal(guildId: string, targetId: string, requesterId: string, current: string | null): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`modcard_note_modal_${guildId}_${targetId}_${requesterId}`)
    .setTitle("Note interne")
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("note")
          .setLabel("Contenu de la note")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(1)
          .setMaxLength(1500)
          .setValue(current ?? "")
          .setPlaceholder("Rédigez une note interne sur cet utilisateur...")
      )
    )
}

function buildPunishModal(
  guildId: string,
  targetId: string,
  requesterId: string,
  action: CardAction
): ModalBuilder {
  const requires = ACTION_REQUIRES_DURATION[action]
  return new ModalBuilder()
    .setCustomId(`modcard_punish_modal_${guildId}_${targetId}_${requesterId}_${action}`)
    .setTitle(CARD_ACTION_LABELS[action])
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("reason")
          .setLabel("Raison")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(2)
          .setMaxLength(512)
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("duration")
          .setLabel("Durée (ex : 10m, 1h, 7d)")
          .setStyle(TextInputStyle.Short)
          .setRequired(requires)
          .setPlaceholder(requires ? "Ex : 10m, 1h, 7d..." : "Non requis pour cette action")
      )
    )
}

export default {
  name: "modview",
  description: "Affiche la fiche de modération complète d'un utilisateur.",
  category: "moderation",
  aliases: ["fiche", "card", "mview", "modcard", "usercard"],
  permissions: ["ManageMessages"],
  usage: "<@utilisateur|id>",
  slash: [
    { name: "utilisateur", description: "Utilisateur", type: ApplicationCommandOptionType.User, required: true },
  ],

  async execute(client: Client, _message: Message, args: string[]) {
    logCommandUse("userinfo", _message)
    const guild = requireGuild(_message)
    if (!guild) return

    const resolved = await resolveTarget(client, guild, args[0] ?? "", false)
    if (!resolved.ok) return replyError(_message, "400 Bad Request", `> *${resolved.error}*`)
    const target = resolved.target

    const { embeds, components } = await renderCard(client, guild.id, target.id, _message.author.id, 0)

    const sent = await _message.reply({ embeds, components })
    cardRefs.set(`${guild.id}:${target.id}`, {
      channelId: sent.channel.id,
      messageId: sent.id,
      requesterId: _message.author.id,
    })

    await logModEvent(
      client,
      guild.id,
      new EmbedBuilder()
        .setTitle(" ")
        .setDescription(
          uiLines(
            uiHeader("pin", "Fiche de modération consultée"),
            "",
            uiField(null, "Utilisateur", `${target.username} (\`${target.id}\`)`),
            uiField(null, "Consultée par", `${_message.author.username} (\`${_message.author.id}\`)`)
          )
        )
        .setColor(CARD_COLOR)
    )
  },

  async handleInteraction(client: Client, interaction: Interaction): Promise<boolean> {
    if (!interaction.inGuild()) return false

    if (interaction.isButton()) {
      const noteMatch = /^modcard_note_(\d+)_(\d+)_(\d+)$/.exec(interaction.customId)
      if (noteMatch) {
        const [, guildId, targetId, requesterId] = noteMatch
        if (interaction.user.id !== requesterId) {
          await interaction.reply({ content: "> *Cette interaction ne vous appartient pas.*", flags: MessageFlags.Ephemeral })
          return true
        }
        const note = await getUserNote(guildId, targetId)
        await interaction.showModal(buildNoteModal(guildId, targetId, requesterId, note?.content ?? null))
        return true
      }

      const pendMatch = /^modcard_pend_([a-f0-9-]+)_(confirm|cancel)$/.exec(interaction.customId)
      if (pendMatch) {
        const dir = pendMatch[2] as "confirm" | "cancel"
        await handlePendingButton(client, interaction, pendMatch[1], dir)
        return true
      }

      const navMatch = /^modcard_nav_(\d+)_(\d+)_(\d+)_(\d+)_(prev|next)$/.exec(interaction.customId)
      if (navMatch) {
        const [, guildId, targetId, requesterId, pageStr, dir] = navMatch
        if (interaction.user.id !== requesterId) {
          await interaction.reply({ content: "> *Cette interaction ne vous appartient pas.*", flags: MessageFlags.Ephemeral })
          return true
        }
        const current = Number(pageStr)
        const requested = dir === "prev" ? Math.max(0, current - 1) : current + 1
        const { embeds, components } = await renderCard(client, guildId, targetId, requesterId, requested)
        await interaction.update({ embeds, components })
        return true
      }
    }

    if (interaction.isStringSelectMenu()) {
      const match = /^modcard_punish_(\d+)_(\d+)_(\d+)$/.exec(interaction.customId)
      if (match) {
        const [, guildId, targetId, requesterId] = match
        if (interaction.user.id !== requesterId) {
          await interaction.reply({ content: "> *Cette interaction ne vous appartient pas.*", flags: MessageFlags.Ephemeral })
          return true
        }
        const action = interaction.values[0] as CardAction
        if (!CARD_ACTIONS.includes(action)) return true
        if (!interaction.memberPermissions?.has(ACTION_PERMISSIONS[action])) {
          await interaction.reply({
            content: `> *Vous n'avez pas la permission nécessaire pour **${CARD_ACTION_LABELS[action]}**.*`,
            flags: MessageFlags.Ephemeral,
          })
          return true
        }
        await interaction.showModal(buildPunishModal(guildId, targetId, requesterId, action))
        return true
      }
    }

    if (interaction.isModalSubmit()) {
      const noteModalMatch = /^modcard_note_modal_(\d+)_(\d+)_(\d+)$/.exec(interaction.customId)
      if (noteModalMatch) {
        const [, guildId, targetId, requesterId] = noteModalMatch
        if (interaction.user.id !== requesterId) {
          await interaction.reply({ content: "> *Cette interaction ne vous appartient pas.*", flags: MessageFlags.Ephemeral })
          return true
        }
        const content = interaction.fields.getTextInputValue("note").trim()
        const note = await setUserNote(guildId, targetId, content, interaction.user.id, interaction.user.username)
        await logModEvent(
          client,
          guildId,
          new EmbedBuilder()
            .setTitle(" ")
            .setDescription(
              uiLines(
                uiHeader("file", `Note de modération ${note.createdAt === note.updatedAt ? "ajoutée" : "modifiée"}`),
                "",
                uiField(null, "Utilisateur", `<@${targetId}> (\`${targetId}\`)`),
                uiField(null, "Auteur", `${note.authorName} (\`${note.authorId}\`)`),
                uiField(null, "Contenu", content)
              )
            )
            .setColor(CARD_COLOR)
        )
        await updateCardMessage(client, guildId, targetId, requesterId, 0).catch(() => undefined)
        await interaction.reply({
          embeds: [
            {
              title: " ",
              description:
                uiLines(
                  uiHeader("check", "Note enregistrée"),
                  "",
                  uiQuote(`La note interne de <@${targetId}> a été ${note.createdAt === note.updatedAt ? "ajoutée" : "mise à jour"}.`)
                ),
              color: CARD_COLOR,
            },
          ],
          flags: MessageFlags.Ephemeral,
        })
        return true
      }

      const punishModalMatch = /^modcard_punish_modal_(\d+)_(\d+)_(\d+)_(\w+)$/.exec(interaction.customId)
      if (punishModalMatch) {
        const [, guildId, targetId, requesterId, actionStr] = punishModalMatch
        if (interaction.user.id !== requesterId) {
          await interaction.reply({ content: "> *Cette interaction ne vous appartient pas.*", flags: MessageFlags.Ephemeral })
          return true
        }
        const action = actionStr as CardAction
        if (!CARD_ACTIONS.includes(action)) return true

        const reason = interaction.fields.getTextInputValue("reason").trim()
        if (!reason) {
          await interaction.reply({ content: "> *La raison est obligatoire.*", flags: MessageFlags.Ephemeral })
          return true
        }

        let duration: number | null = null
        if (ACTION_REQUIRES_DURATION[action]) {
          const raw = interaction.fields.getTextInputValue("duration").trim()
          duration = parseTime(raw)
          if (duration === null) {
            await interaction.reply({
              content: "> *Durée invalide. Exemples : `10m`, `1h`, `7d`.*",
              flags: MessageFlags.Ephemeral,
            })
            return true
          }
          const limitError = validateCardDuration(action, duration)
          if (limitError) {
            await interaction.reply({ content: `> *${limitError}*`, flags: MessageFlags.Ephemeral })
            return true
          }
        }

        if (!interaction.memberPermissions?.has(ACTION_PERMISSIONS[action])) {
          await interaction.reply({
            content: `> *Vous n'avez pas la permission nécessaire pour **${CARD_ACTION_LABELS[action]}**.*`,
            flags: MessageFlags.Ephemeral,
          })
          return true
        }

        const token = randomUUID()
        pendingSanctions.set(token, { guildId, targetId, requesterId, action, reason, duration })
        setTimeout(() => pendingSanctions.delete(token), 5 * 60_000).unref()

        const confirmationRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`modcard_pend_${token}_confirm`)
            .setLabel("Confirmer")
            .setEmoji(appEmojiOrFallback("check"))
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`modcard_pend_${token}_cancel`)
            .setLabel("Annuler")
            .setEmoji(appEmojiOrFallback("cancel"))
            .setStyle(ButtonStyle.Secondary)
        )

        await interaction.reply({
          embeds: [
            {
              title: " ",
              description: uiLines(
                uiHeader("loop", "Confirmation de sanction"),
                "",
                uiField(null, "Action", CARD_ACTION_LABELS[action]),
                uiField(null, "Utilisateur", `<@${targetId}>`),
                uiField(null, "Raison", reason),
                uiField(null, "Durée", duration ? formatTime(duration) : "Permanente"),
                uiQuote(`Cliquez sur **Confirmer** pour appliquer la sanction.`)
              ),
              color: CARD_COLOR,
            },
          ],
          components: [confirmationRow],
          flags: MessageFlags.Ephemeral,
        })
        return true
      }
    }

    return false
  },
}

async function handlePendingButton(
  client: Client,
  interaction: import("discord.js").ButtonInteraction,
  token: string,
  dir: "confirm" | "cancel"
): Promise<void> {
  const pending = pendingSanctions.get(token)
  if (!pending) {
    await interaction.reply({ content: "> *Cette demande a expiré. Lancez à nouveau la sanction.*", flags: MessageFlags.Ephemeral })
    return
  }
  if (interaction.user.id !== pending.requesterId) {
    await interaction.reply({ content: "> *Cette interaction ne vous appartient pas.*", flags: MessageFlags.Ephemeral })
    return
  }

  await interaction.deferUpdate()

  if (dir === "cancel") {
    pendingSanctions.delete(token)
    await interaction.editReply({
      embeds: [
        {
          title: " ",
          description: uiLines(uiHeader("cancel", "Sanction annulée"), "", uiQuote(`Aucune modification n'a été appliquée.`)),
          color: CARD_COLOR,
        },
      ],
      components: [],
    })
    return
  }

  const guild = client.guilds.cache.get(pending.guildId)
  if (!guild) {
    pendingSanctions.delete(token)
    await interaction.editReply({
      embeds: [
        {
          title: " ",
          description: uiLines(uiHeader("cancel", "Erreur"), "", uiQuote(`Serveur introuvable.`)),
          color: 0xe82c20,
        },
      ],
      components: [],
    })
    return
  }

  const user = await client.users.fetch(pending.targetId).catch(() => null)
  const target: CaseTarget = {
    id: pending.targetId,
    username: user?.username ?? "Utilisateur inconnu",
    globalName: user?.globalName ?? null,
  }
  const moderator: CaseActor = { id: pending.requesterId, username: interaction.user.username }

  const result = await applyPunishment(client, guild, target, moderator, pending.action, pending.reason, pending.duration)

  if (!result.ok) {
    await interaction.editReply({
      embeds: [
        {
          title: " ",
          description: uiLines(
            uiHeader("cancel", "Sanction refusée"),
            "",
            uiField(null, "Action", CARD_ACTION_LABELS[pending.action]),
            uiField(null, "Utilisateur", `<@${pending.targetId}>`),
            uiQuote(`${result.error}`)
          ),
          color: 0xe82c20,
        },
      ],
      components: [],
    })
  } else {
    const c = result.result.caseDoc
    await interaction.editReply({
      embeds: [
        {
          title: " ",
          description: uiLines(
            uiHeader("check", `${CARD_ACTION_LABELS[pending.action]} effectuée`),
            "",
            uiField(null, "Utilisateur", `<@${pending.targetId}> (\`${pending.targetId}\`)`),
            uiField(null, "Raison", pending.reason),
            pending.duration ? uiField(null, "Durée", uiCode(formatTime(pending.duration))) : null,
            uiField(null, "Case", uiCode(c.caseIdFormatted)),
            result.result.dm.status === "failed" && uiHint(`${appEmojiText("cancel")} DM impossible à envoyer : ${result.result.dm.error}`)
          ),
          color: UI_ACCENT.on,
        },
      ],
      components: [],
    })
    await updateCardMessage(client, pending.guildId, pending.targetId, pending.requesterId, 0).catch(() => undefined)
  }

  pendingSanctions.delete(token)
}
