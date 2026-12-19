import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"

export default {
  name: "reverse",
  description: "Écrit un texte à l'envers.",
  category: "fun",
  aliases: ["envers"],
  permissions: [],
  usage: "<texte>",
  slash: [{ name: "texte", description: "Texte", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("reverse", message)
    const text = args.join(" ").trim()
    if (!text) return replyError(message, "400 Bad Request", "> *Donnez un texte.*")
    await message.reply({ content: [...text].reverse().join("").slice(0, 2000), allowedMentions: { parse: [] } })
  },
}
