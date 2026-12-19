import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiLines, uiQuote } from "../../utils/ui.js"

const ANSWERS = [
  "C'est certain.", "Sans aucun doute.", "Oui, absolument.", "Tu peux compter dessus.", "Très probablement.",
  "Les signes disent oui.", "Réponse floue, réessaie.", "Redemande plus tard.", "Mieux vaut ne pas te le dire maintenant.",
  "Concentre-toi et redemande.", "N'y compte pas.", "Ma réponse est non.", "Mes sources disent non.", "Peu probable.", "Très douteux.",
]

export default {
  name: "8ball",
  description: "Pose une question à la boule magique.",
  category: "fun",
  aliases: ["boule", "magic8"],
  permissions: [],
  usage: "<question>",
  slash: [{ name: "question", description: "Ta question", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("8ball", message)
    const question = args.join(" ").trim()
    if (!question) return replyError(message, "400 Bad Request", "> *Pose une question !*")
    const answer = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]
    await message.reply({
      embeds: [uiEmbed("pin", "Boule magique", uiLines("", uiQuote(question.slice(0, 300)), "", `## ${answer}`), { color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
