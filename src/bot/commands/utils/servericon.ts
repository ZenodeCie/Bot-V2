import { ActionRowBuilder, ButtonBuilder, ButtonStyle, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { uiEmbed } from "../../utils/ui.js"

export default {
  name: "servericon",
  description: "Affiche l'icône du serveur en grand.",
  category: "utils",
  aliases: ["icon", "guildicon"],
  permissions: [],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("servericon", message)
    const guild = requireGuild(message)
    if (!guild) return
    const url = guild.iconURL({ size: 4096 })
    if (!url) return replyError(message, "404 Not Found", "> *Ce serveur n'a pas d'icône.*")
    await message.reply({
      embeds: [uiEmbed("settings", `Icône de ${guild.name}`, "", { color: colors.prime }).setImage(url)],
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setLabel("Ouvrir").setStyle(ButtonStyle.Link).setURL(url))],
    })
  },
}
