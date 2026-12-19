import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, requireGuild, resolveIdFromArg } from "../../utils/moderation/helpers.js"
import { ACTION_LABELS, ModCase } from "../../utils/moderation/schema.js"
import { uiCode, uiEmbed, uiField, uiHint, uiLines, uiSection } from "../../utils/ui.js"

const PERIOD_MS = 30 * 86_400_000
const TOP = 10

export default {
  name: "modstats",
  description: "Statistiques de modération des 30 derniers jours (serveur ou modérateur).",
  category: "moderation",
  aliases: ["mstats", "staffstats"],
  permissions: ["ManageMessages"],
  usage: "[@modérateur]",
  slash: [{ name: "moderateur", description: "Modérateur (serveur entier par défaut)", type: ApplicationCommandOptionType.User, required: false }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("modstats", message)
    const guild = requireGuild(message)
    if (!guild) return
    const moderatorId = args[0] ? resolveIdFromArg(args[0]) : null
    const since = Date.now() - PERIOD_MS
    const query: Record<string, unknown> = { guildId: guild.id, startedAt: { $gte: since }, status: { $nin: ["FAILED", "DENIED"] } }
    if (moderatorId) query.moderatorId = moderatorId
    const cases = await ModCase.find(query).lean()

    const byAction = new Map<string, number>()
    const byModerator = new Map<string, number>()
    for (const c of cases) {
      byAction.set(ACTION_LABELS[c.action], (byAction.get(ACTION_LABELS[c.action]) ?? 0) + 1)
      if (c.moderatorId) byModerator.set(c.moderatorId, (byModerator.get(c.moderatorId) ?? 0) + 1)
    }
    const actions = [...byAction.entries()].sort((a, b) => b[1] - a[1]).map(([label, n]) => uiField(null, label, uiCode(n)))
    const ranking = [...byModerator.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP).map(([id, n], i) => `> ${uiCode(`#${i + 1}`)} <@${id}> · ${uiCode(n)}`)

    const body = uiLines(
      "",
      uiField(null, "Actions", uiCode(cases.length)),
      "",
      uiSection("cancel", "Par type"),
      actions.length ? actions.join("\n") : uiHint("Aucune action"),
      !moderatorId && ranking.length > 0 && `\n${uiSection("people", "Modérateurs les plus actifs")}\n${ranking.join("\n")}`
    )
    await message.reply({
      embeds: [uiEmbed("file", "Statistiques de modération", body, { subtitle: moderatorId ? `<@${moderatorId}> · 30 derniers jours` : "30 derniers jours", color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
