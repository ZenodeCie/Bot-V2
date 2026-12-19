import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const NUMBER_EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"]
const YES_NO = ["👍", "👎"]

export default {
  name: "poll",
  description: "Crée un sondage à réactions (question | option 1 | option 2 …, ou oui/non).",
  category: "fun",
  aliases: ["sondage", "vote"],
  permissions: ["ManageMessages"],
  usage: "<question> [| option 1 | option 2 …]",
  slash: [{ name: "contenu", description: "Question | option 1 | option 2 … (sans options = oui/non)", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("poll", message)
    const parts = args.join(" ").split("|").map((p) => p.trim()).filter(Boolean)
    const question = parts.shift()
    if (!question) return replyError(message, "400 Bad Request", "> *Exemple : `poll Pizza ou sushi ? | Pizza | Sushi`.*")
    if (parts.length === 1 || parts.length > NUMBER_EMOJIS.length) {
      return replyError(message, "400 Bad Request", `> *Donnez entre 2 et ${NUMBER_EMOJIS.length} options, ou aucune pour un oui/non.*`)
    }
    const emojis = parts.length ? NUMBER_EMOJIS.slice(0, parts.length) : YES_NO
    const body = parts.length ? uiLines("", ...parts.map((p, i) => `> ${emojis[i]} ${p.slice(0, 100)}`)) : ""
    const embed = uiEmbed("file", question.slice(0, 200), uiLines(body, "", uiHint(`Sondage de ${message.author.username} · votez avec les réactions`)), {
      color: colors.prime,
      timestamp: true,
    })
    const sent = await message.reply({ embeds: [embed], allowedMentions: { parse: [] } })
    for (const emoji of emojis) await sent.react(emoji).catch(() => undefined)
  },
}
