import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

export default {
  name: "countdown",
  description: "Compte à rebours jusqu'à une date (JJ/MM/AAAA [HH:MM]).",
  category: "fun",
  aliases: ["cd", "rebours"],
  permissions: [],
  usage: "<JJ/MM/AAAA [HH:MM]> [titre]",
  slash: [
    { name: "date", description: "JJ/MM/AAAA ou JJ/MM/AAAA HH:MM", type: ApplicationCommandOptionType.String, required: true },
    { name: "titre", description: "Nom de l'événement", type: ApplicationCommandOptionType.String, required: false },
  ],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("countdown", message)
    const text = args.join(" ")
    const match = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(text)
    if (!match) return replyError(message, "400 Bad Request", "> *Date invalide. Exemple : `countdown 31/12/2026 23:59 Nouvel an`.*")
    const target = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4] ?? 0), Number(match[5] ?? 0)).getTime()
    if (Number.isNaN(target)) return replyError(message, "400 Bad Request", "> *Date invalide.*")
    const title = text.replace(match[0], "").trim() || "Compte à rebours"
    const unix = Math.floor(target / 1000)
    const past = target < Date.now()
    await message.reply({
      embeds: [uiEmbed("loop", title.slice(0, 100), uiLines("", `## <t:${unix}:R>`, `> <t:${unix}:F>`, past && uiHint("Cette date est déjà passée")), { color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
