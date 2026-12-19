import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, resolveIdFromArg } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiLines, uiProgress } from "../../utils/ui.js"

/** Score stable pour une paire (même résultat à chaque fois, ordre indifférent). */
function pairScore(a: string, b: string): number {
  const [x, y] = [a, b].sort()
  let hash = 0
  for (const char of `${x}:${y}`) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % 101
}

function verdict(score: number): string {
  if (score >= 90) return "Âmes sœurs 💞"
  if (score >= 70) return "Très bon match 💖"
  if (score >= 50) return "Ça peut le faire 💛"
  if (score >= 25) return "Amitié avant tout 🤝"
  return "Mission impossible 💔"
}

export default {
  name: "ship",
  description: "Calcule la compatibilité entre deux membres.",
  category: "fun",
  aliases: ["love", "compat"],
  permissions: [],
  usage: "<@membre> [@membre]",
  slash: [
    { name: "membre", description: "Premier membre", type: ApplicationCommandOptionType.User, required: true },
    { name: "autre", description: "Second membre (vous par défaut)", type: ApplicationCommandOptionType.User, required: false },
  ],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("ship", message)
    const first = resolveIdFromArg(args[0] ?? "")
    const second = args[1] ? resolveIdFromArg(args[1]) : message.author.id
    if (!first || !second) return replyError(message, "400 Bad Request", "> *Mentionnez un ou deux membres.*")
    const score = pairScore(first, second)
    await message.reply({
      embeds: [uiEmbed("people", "Compatibilité", uiLines("", `> <@${first}> × <@${second}>`, `## ${score}%`, `> ${uiProgress(score, 100)}`, `> ${verdict(score)}`), { color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
