import { ActionRowBuilder, ApplicationCommandOptionType, ButtonBuilder, ButtonStyle, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiHint, uiLines, uiQuote } from "../../utils/ui.js"

const LINK = /discord(?:app)?\.com\/channels\/(\d{17,20})\/(\d{17,20})\/(\d{17,20})/

export default {
  name: "quote",
  description: "Cite un message à partir de son lien.",
  category: "utils",
  aliases: ["citer", "q"],
  permissions: [],
  usage: "<lien du message>",
  slash: [{ name: "lien", description: "Lien du message", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("quote", message)
    const guild = requireGuild(message)
    if (!guild) return
    const match = LINK.exec(args.join(" "))
    if (!match || match[1] !== guild.id) return replyError(message, "400 Bad Request", "> *Donnez le lien d'un message de ce serveur.*")
    const channel = guild.channels.cache.get(match[2])
    if (!channel?.isTextBased()) return replyError(message, "404 Not Found", "> *Salon introuvable.*")
    const member = message.member
    if (!member || !channel.permissionsFor(member).has(["ViewChannel", "ReadMessageHistory"])) {
      return replyError(message, "403 Forbidden", "> *Vous n'avez pas accès à ce salon.*")
    }
    const quoted = await channel.messages.fetch(match[3]).catch(() => null)
    if (!quoted) return replyError(message, "404 Not Found", "> *Message introuvable.*")

    const image = quoted.attachments.find((a) => a.contentType?.startsWith("image/"))
    const embed = uiEmbed(
      "file",
      quoted.member?.displayName ?? quoted.author.username,
      uiLines("", quoted.content ? uiQuote(quoted.content.slice(0, 1500)) : uiHint("(pas de texte)"), "", uiHint(`#${channel.name} · <t:${Math.floor(quoted.createdTimestamp / 1000)}:f>`)),
      { color: quoted.member?.displayColor || colors.prime }
    ).setThumbnail(quoted.author.displayAvatarURL({ size: 128 }))
    if (image) embed.setImage(image.url)
    await message.reply({
      embeds: [embed],
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setLabel("Aller au message").setStyle(ButtonStyle.Link).setURL(quoted.url))],
      allowedMentions: { parse: [] },
    })
  },
}
