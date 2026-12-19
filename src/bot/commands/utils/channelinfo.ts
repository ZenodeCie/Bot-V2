import { ApplicationCommandOptionType, ChannelType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild, resolveChannelIdFromArg } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines, uiYesNo } from "../../utils/ui.js"

const TYPE_LABELS: Partial<Record<ChannelType, string>> = {
  [ChannelType.GuildText]: "Textuel",
  [ChannelType.GuildVoice]: "Vocal",
  [ChannelType.GuildCategory]: "Catégorie",
  [ChannelType.GuildAnnouncement]: "Annonces",
  [ChannelType.GuildStageVoice]: "Conférence",
  [ChannelType.GuildForum]: "Forum",
  [ChannelType.GuildMedia]: "Média",
  [ChannelType.PublicThread]: "Fil public",
  [ChannelType.PrivateThread]: "Fil privé",
  [ChannelType.AnnouncementThread]: "Fil d'annonce",
}

export default {
  name: "channelinfo",
  description: "Affiche la fiche d'un salon.",
  category: "utils",
  aliases: ["ci", "salon-info"],
  permissions: [],
  usage: "[#salon]",
  slash: [{ name: "salon", description: "Salon (actuel par défaut)", type: ApplicationCommandOptionType.Channel, required: false }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("channelinfo", message)
    const guild = requireGuild(message)
    if (!guild) return
    const id = args[0] ? resolveChannelIdFromArg(args[0]) : message.channelId
    const channel = id ? guild.channels.cache.get(id) : null
    if (!channel) return replyError(message, "404 Not Found", "> *Salon introuvable.*")
    const created = Math.floor(channel.createdTimestamp! / 1000)
    const topic = "topic" in channel && channel.topic ? channel.topic.slice(0, 300) : null
    const slowmode = "rateLimitPerUser" in channel ? channel.rateLimitPerUser ?? 0 : 0
    const nsfw = "nsfw" in channel ? Boolean(channel.nsfw) : false
    const members = "members" in channel && channel.isVoiceBased() ? channel.members.size : null

    const embed = uiEmbed(
      "file",
      channel.name,
      uiLines(
        "",
        uiField(null, "Salon", `<#${channel.id}>`),
        uiField(null, "Type", uiCode(TYPE_LABELS[channel.type] ?? String(channel.type))),
        channel.parent && uiField(null, "Catégorie", channel.parent.name),
        uiField(null, "Créé", `<t:${created}:D> · <t:${created}:R>`),
        slowmode > 0 && uiField(null, "Slowmode", uiCode(`${slowmode}s`)),
        uiField(null, "NSFW", uiYesNo(nsfw)),
        members !== null && uiField(null, "Connectés", uiCode(members)),
        topic && uiField(null, "Sujet", topic)
      ),
      { subtitle: `ID ${channel.id}`, color: colors.prime }
    )
    await message.reply({ embeds: [embed] })
  },
}
