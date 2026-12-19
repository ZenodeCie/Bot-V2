import { ActionRowBuilder, ApplicationCommandOptionType, ButtonBuilder, ButtonStyle, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild, resolveChannelIdFromArg } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiField, uiLines, uiQuote } from "../../utils/ui.js"

export default {
  name: "firstmessage",
  description: "Donne le lien du premier message d'un salon.",
  category: "utils",
  aliases: ["first", "fm"],
  permissions: [],
  usage: "[#salon]",
  slash: [{ name: "salon", description: "Salon (actuel par défaut)", type: ApplicationCommandOptionType.Channel, required: false }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("firstmessage", message)
    const guild = requireGuild(message)
    if (!guild) return
    const id = args[0] ? resolveChannelIdFromArg(args[0]) : message.channelId
    const channel = id ? guild.channels.cache.get(id) : null
    if (!channel || !channel.isTextBased()) return replyError(message, "404 Not Found", "> *Salon textuel introuvable.*")
    const first = (await channel.messages.fetch({ after: "0", limit: 1 }).catch(() => null))?.first()
    if (!first) return replyError(message, "404 Not Found", "> *Aucun message trouvé (ou accès refusé).*")
    const preview = first.content ? first.content.slice(0, 200) : "*(pas de texte)*"
    await message.reply({
      embeds: [
        uiEmbed("pin", "Premier message", uiLines("", uiField(null, "Auteur", `<@${first.author.id}>`), uiField(null, "Date", `<t:${Math.floor(first.createdTimestamp / 1000)}:F>`), uiQuote(preview)), {
          subtitle: `<#${channel.id}>`,
          color: colors.prime,
        }),
      ],
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setLabel("Aller au message").setStyle(ButtonStyle.Link).setURL(first.url))],
      allowedMentions: { parse: [] },
    })
  },
}
