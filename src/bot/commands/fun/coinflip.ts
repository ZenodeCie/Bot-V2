import { type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse } from "../../utils/moderation/helpers.js"
import { uiEmbed } from "../../utils/ui.js"

export default {
  name: "coinflip",
  description: "Pile ou face.",
  category: "fun",
  aliases: ["flip", "pileouface", "pf"],
  permissions: [],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("coinflip", message)
    const heads = Math.random() < 0.5
    await message.reply({ embeds: [uiEmbed("loop", heads ? "Pile !" : "Face !", "", { subtitle: "La pièce a parlé", color: colors.prime })] })
  },
}
