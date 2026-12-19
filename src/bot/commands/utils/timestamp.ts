import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import parseTime from "../../utils/parseTime.js"
import { uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const STYLES: Array<[string, string]> = [
  ["t", "Heure courte"],
  ["T", "Heure longue"],
  ["d", "Date courte"],
  ["D", "Date longue"],
  ["f", "Date et heure"],
  ["F", "Date et heure complètes"],
  ["R", "Relatif"],
]

/** Accepte une durée relative (`2h`, `3d`), un timestamp Unix ou une date ISO / JJ/MM/AAAA [HH:MM]. */
function parseMoment(input: string): number | null {
  const raw = input.trim()
  if (!raw) return Date.now()
  if (/^\d{9,13}$/.test(raw)) return raw.length > 10 ? Number(raw) : Number(raw) * 1000
  const relative = parseTime(raw.replace(/^\+/, ""))
  if (relative !== null) return Date.now() + relative
  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(raw)
  if (fr) return new Date(Number(fr[3]), Number(fr[2]) - 1, Number(fr[1]), Number(fr[4] ?? 0), Number(fr[5] ?? 0)).getTime()
  const parsed = Date.parse(raw)
  return Number.isNaN(parsed) ? null : parsed
}

export default {
  name: "timestamp",
  description: "Génère les timestamps Discord (<t:…>) pour une date ou une durée.",
  category: "utils",
  aliases: ["ts", "time"],
  permissions: [],
  usage: "[2h | 25/12/2026 18:00 | 1767225600]",
  slash: [{ name: "moment", description: "Durée relative, date ou timestamp", type: ApplicationCommandOptionType.String, required: false }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("timestamp", message)
    const ms = parseMoment(args.join(" "))
    if (ms === null) return replyError(message, "400 Bad Request", "> *Date invalide. Exemples : `2h`, `25/12/2026 18:00`, `1767225600`.*")
    const unix = Math.floor(ms / 1000)
    const embed = uiEmbed(
      "loop",
      "Timestamps",
      uiLines("", ...STYLES.map(([style, label]) => `> <t:${unix}:${style}> · \`<t:${unix}:${style}>\` — ${label}`), "", uiHint("Copiez le code entre accents graves pour l'utiliser")),
      { color: colors.prime }
    )
    await message.reply({ embeds: [embed] })
  },
}
