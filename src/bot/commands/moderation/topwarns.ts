import { type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, requireGuild } from "../../utils/moderation/helpers.js"
import { Warning } from "../../utils/moderation/schema.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const TOP = 10

export default {
  name: "topwarns",
  description: "Membres ayant le plus d'avertissements actifs.",
  category: "moderation",
  aliases: ["warnboard", "mostwarned"],
  permissions: ["ManageMessages"],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("topwarns", message)
    const guild = requireGuild(message)
    if (!guild) return
    const warnings = await Warning.find({ guildId: guild.id, revoked: false }).lean()
    const counts = new Map<string, number>()
    for (const w of warnings) counts.set(w.userId, (counts.get(w.userId) ?? 0) + 1)
    const ranking = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)
    const body = ranking.length
      ? uiLines("", ...ranking.map(([id, n], i) => `> ${uiCode(`#${i + 1}`)} <@${id}> · ${uiCode(`${n} avertissement${n > 1 ? "s" : ""}`)}`))
      : uiLines("", uiHint("Aucun avertissement actif"))
    await message.reply({
      embeds: [uiEmbed("cancel", "Classement des avertissements", body, { subtitle: `${warnings.length} avertissements actifs`, color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
