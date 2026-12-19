import { ChannelType, GuildVerificationLevel, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines, uiSection } from "../../utils/ui.js"

const VERIFICATION_LABELS: Record<GuildVerificationLevel, string> = {
  [GuildVerificationLevel.None]: "Aucune",
  [GuildVerificationLevel.Low]: "Faible",
  [GuildVerificationLevel.Medium]: "Moyenne",
  [GuildVerificationLevel.High]: "Élevée",
  [GuildVerificationLevel.VeryHigh]: "Très élevée",
}

export default {
  name: "serverinfo",
  description: "Affiche la fiche du serveur.",
  category: "utils",
  aliases: ["si", "server", "guildinfo"],
  permissions: [],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("serverinfo", message)
    const guild = requireGuild(message)
    if (!guild) return

    const channels = guild.channels.cache
    const count = (types: ChannelType[]) => channels.filter((c) => types.includes(c.type)).size
    const bots = guild.members.cache.filter((m) => m.user.bot).size
    const created = Math.floor(guild.createdTimestamp / 1000)

    const embed = uiEmbed(
      "settings",
      guild.name,
      uiLines(
        "",
        uiField(null, "Propriétaire", `<@${guild.ownerId}>`),
        uiField(null, "Créé", `<t:${created}:D> · <t:${created}:R>`),
        uiField(null, "Vérification", uiCode(VERIFICATION_LABELS[guild.verificationLevel])),
        "",
        uiSection("people", "Membres"),
        uiField(null, "Total", uiCode(guild.memberCount)),
        uiField(null, "Bots (en cache)", uiCode(bots)),
        uiField(null, "Boosts", `${uiCode(guild.premiumSubscriptionCount ?? 0)} · niveau ${uiCode(guild.premiumTier)}`),
        "",
        uiSection("file", "Structure"),
        uiField(null, "Salons texte", uiCode(count([ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum]))),
        uiField(null, "Salons vocaux", uiCode(count([ChannelType.GuildVoice, ChannelType.GuildStageVoice]))),
        uiField(null, "Catégories", uiCode(count([ChannelType.GuildCategory]))),
        uiField(null, "Rôles", uiCode(guild.roles.cache.size - 1)),
        uiField(null, "Emojis", uiCode(guild.emojis.cache.size))
      ),
      { subtitle: `ID ${guild.id}`, color: colors.prime }
    )
    const icon = guild.iconURL({ size: 256 })
    if (icon) embed.setThumbnail(icon)
    const banner = guild.bannerURL({ size: 1024 })
    if (banner) embed.setImage(banner)
    await message.reply({ embeds: [embed], allowedMentions: { parse: [] } })
  },
}
