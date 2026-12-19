import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"

export default {
  name: "mock",
  description: "TrAnSfOrMe Un TeXtE eN tExTe MoQuEuR.",
  category: "fun",
  aliases: ["spongebob"],
  permissions: [],
  usage: "<texte>",
  slash: [{ name: "texte", description: "Texte", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("mock", message)
    const text = args.join(" ").trim()
    if (!text) return replyError(message, "400 Bad Request", "> *Donnez un texte.*")
    let upper = false
    const mocked = [...text].map((char) => {
      if (!/\p{L}/u.test(char)) return char
      upper = !upper
      return upper ? char.toLowerCase() : char.toUpperCase()
    })
    await message.reply({ content: mocked.join("").slice(0, 2000), allowedMentions: { parse: [] } })
  },
}
