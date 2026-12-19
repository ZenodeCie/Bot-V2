import {
  ApplicationCommandOptionType,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  type Client,
  type Guild,
  type Message,
} from "discord.js"
import { uiCode, uiField, uiHint, uiLines, uiSection } from "../../utils/ui.js"
import { appEmojiText, type AppEmojiName } from "../../utils/appEmojis.js"
import { logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"

const COMPONENTS_V2_FLAGS = MessageFlags.IsComponentsV2
const CONTAINER_ACCENT = 0x2b2d31

const STATUS_EMOJIS: Record<string, AppEmojiName> = {
  online: "check",
  idle: "loop",
  dnd: "cancel",
  offline: "file",
}

const STATUS_LABELS: Record<string, string> = {
  online: "En ligne",
  idle: "Inactif",
  dnd: "Ne pas déranger",
  offline: "Hors ligne",
}

const DEVICE_LABELS: Record<string, string> = {
  desktop: "Desktop",
  mobile: "Mobile",
  web: "Web",
}

async function renderCard(client: Client, guildId: string, targetId: string): Promise<ContainerBuilder[]> {
  const guild: Guild | null = client.guilds.cache.get(guildId) ?? null
  const member = guild ? await guild.members.fetch(targetId).catch(() => null) : null
  let user = member?.user ?? null
  if (!user) {
    user = await client.users.fetch(targetId).catch(() => null)
  } else {
    user = await user.fetch().catch(() => user)
  }

  const username = user?.username ?? "Utilisateur inconnu"
  const displayName = user?.globalName ?? member?.nickname ?? username
  const statusRaw = member?.presence?.status ?? "offline"
  const statusName = STATUS_EMOJIS[statusRaw] ?? "file"
  const statusLabel = STATUS_LABELS[statusRaw] ?? "Hors ligne"
  const statusTag = `${appEmojiText(statusName)} ${statusLabel}`
  const deviceKey = member?.presence
    ? member.presence.clientStatus?.desktop
      ? "desktop"
      : member.presence.clientStatus?.mobile
        ? "mobile"
        : member.presence.clientStatus?.web
          ? "web"
          : ""
    : ""
  const deviceTag = deviceKey ? `${appEmojiText("cog")} ${DEVICE_LABELS[deviceKey]}` : "—"

  const roles = member
    ? [...member.roles.cache.values()]
        .filter((r) => r.id !== member.guild.id)
        .sort((a, b) => b.position - a.position)
    : []
  const topRole = roles[0] ?? null
  const rolesText: string[] = roles.slice(0, 8).map((r) => r.toString())
  if (roles.length > 8) rolesText.push("…")

  const profile = new ContainerBuilder().setAccentColor(topRole && topRole.color !== 0 ? topRole.color : CONTAINER_ACCENT)

  const bannerUrl = user?.bannerURL({ size: 4096 }) ?? guild?.bannerURL({ size: 4096 }) ?? null
  if (bannerUrl) {
    const item = new MediaGalleryItemBuilder({ media: { url: bannerUrl } })
    profile.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(item))
  }

  profile.addSectionComponents((sectionBuilder) =>
    sectionBuilder
      .addTextDisplayComponents((t) =>
        t.setContent(
          uiLines(
            `## ${displayName}`,
            `-# <@${targetId}> · ${username}${user?.bot ? " · BOT" : ""}${member?.premiumSince ? " · Booster" : ""}`,
            "",
            uiField(null, "Statut", statusTag),
            member?.presence && uiField(null, "Appareil", deviceTag)
          )
        )
      )
      .setThumbnailAccessory((thumb) =>
        thumb.setURL(user?.displayAvatarURL({ size: 128 }) ?? "https://cdn.discordapp.com/embed/avatars/0.png")
      )
  )

  profile.addSeparatorComponents((s) => s.setDivider(true))

  const createdTs = user ? Math.floor(user.createdTimestamp / 1000) : null
  const joinedTs = member?.joinedTimestamp ? Math.floor(member.joinedTimestamp / 1000) : null

  profile.addTextDisplayComponents((t) =>
    t.setContent(
      uiLines(
        uiSection("loop", "Dates"),
        uiField(null, "Compte créé", createdTs ? `<t:${createdTs}:d> · <t:${createdTs}:R>` : "—"),
        uiField(null, "Membre depuis", joinedTs ? `<t:${joinedTs}:d> · <t:${joinedTs}:R>` : "*A quitté le serveur*"),
        "",
        uiSection("people", `Rôles ${uiCode(roles.length)}`),
        topRole && uiField(null, "Principal", `${topRole}`),
        `> ${rolesText.length > 0 ? rolesText.join(" ") : "*Aucun rôle*"}`
      )
    )
  )

  profile.addTextDisplayComponents((t) => t.setContent(uiHint(`ID ${targetId}`)))

  return [profile]

}

export default {
  name: "userinfo",
  description: "Affiche les informations de base d'un membre.",
  category: "utils",
  aliases: ["fiche", "card", "ui"],
  permissions: ["ManageMessages"],
  usage: "<@utilisateur|id>",
  slash: [
    { name: "utilisateur", description: "Membre à inspecter", type: ApplicationCommandOptionType.User, required: false },
  ],

  async execute(client: Client, _message: Message, args: string[]) {
    logCommandUse("userinfo", _message)
    const guild = requireGuild(_message)
    if (!guild) return

    const resolved = await resolveTarget(client, guild, args[0] ?? _message.author.id, false)
    if (!resolved.ok) return replyError(_message, "400 Bad Request", `> *${resolved.error}*`)
    const target = resolved.target

    const containers = await renderCard(client, guild.id, target.id)
    await _message.reply({ components: containers, flags: COMPONENTS_V2_FLAGS, allowedMentions: { parse: [] } })
  },
}