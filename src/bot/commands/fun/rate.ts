import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiLines, uiProgress } from "../../utils/ui.js"

/** Note stable : la même chose obtient toujours la même note. */
function stableScore(value: string): number {
  let hash = 7
  for (const char of value.toLowerCase()) hash = (hash * 33 + char.charCodeAt(0)) >>> 0
  return hash % 11
}

export default {
  name: "rate",
  description: "Donne une note sur 10 à n'importe quoi.",
  category: "fun",
  aliases: ["note10", "noter"],
  permissions: [],
  usage: "<chose à noter>",
  slash: [{ name: "chose", description: "Ce qu'il faut noter", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("rate", message)
    const thing = args.join(" ").trim()
    if (!thing) return replyError(message, "400 Bad Request", "> *Que dois-je noter ?*")
    const score = stableScore(thing)
    await message.reply({
      embeds: [uiEmbed("check", "Verdict", uiLines("", `> ${thing.slice(0, 200)}`, `## ${score}/10`, `> ${uiProgress(score, 10)}`), { color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
