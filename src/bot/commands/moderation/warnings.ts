import type { Client, Message } from "discord.js"
import { ApplicationCommandOptionType } from "discord.js"
import {
  formatDate,
  logCommandUse,
  replyError,
  requireGuild,
  resolveTarget,
} from "../../utils/moderation/helpers.js"
import { Warning } from "../../utils/moderation/schema.js"
import {
  buildNavRow,
  handlePageNav,
  type PageRenderResult,
} from "../../utils/moderation/pagination.js"
import { uiCode, uiField, uiHeader, uiHint, uiLines } from "../../utils/ui.js"

const PER_PAGE = 5

async function renderWarningsPage(guildId: string, userId: string, page: number): Promise<PageRenderResult> {
  const all = await Warning.find({ guildId, userId }).sort({ warningId: -1 }).lean()
  const active = all.filter((w) => !w.revoked).length
  const revoked = all.length - active
  const totalPages = Math.max(1, Math.ceil(all.length / PER_PAGE))
  const safe = Math.min(page, totalPages - 1)
  const slice = all.slice(safe * PER_PAGE, (safe + 1) * PER_PAGE)
  const username = all[0]?.username ?? userId

  const lines = slice.map((w) => {
    const status = w.revoked
      ? `**Révoqué** — par <@${w.revokedBy ?? "inconnu"}> le ${formatDate(w.revokedAt ?? w.timestamp)}`
      : "**Actif**"
    return uiLines(
      `### ${w.warningIdFormatted} · ${status}`,
      uiField(null, "Raison", w.reason),
      uiField(null, "Modérateur", `<@${w.moderatorId}>`),
      uiField(null, "Case", uiCode(w.caseIdFormatted)),
      w.revoked && uiField(null, "Raison de révocation", w.revokeReason ?? "—"),
      uiHint(`${formatDate(w.timestamp)} · <t:${Math.floor(w.timestamp / 1000)}:R>`)
    )
  })

  const embed = {
    title: " ",
    description: uiLines(
      uiHeader("file", `Avertissements de ${username}`, `<@${userId}> · page ${safe + 1}/${totalPages}`),
      "",
      uiField(null, "Total", `${uiCode(all.length)} · ${uiCode(`${active} actif${active > 1 ? "s" : ""}`)} · ${uiCode(`${revoked} révoqué${revoked > 1 ? "s" : ""}`)}`),
      "",
      lines.join("\n\n") || uiHint("Aucun avertissement")
    ),
    color: 0xf4e00b,
  }

  return { embeds: [embed], totalPages }
}

export default {
  name: "warnings",
  description: "Affiche tous les avertissements d'un utilisateur.",
  category: "moderation",
  aliases: ["warns", "avertissements"],
  permissions: ["ManageMessages"],
  usage: "<@utilisateur|id>",
  slash: [
    { name: "utilisateur", description: "Utilisateur", type: ApplicationCommandOptionType.User, required: true },
  ],

  async execute(client: Client, _message: Message, args: string[]) {
    logCommandUse("warnings", _message)
    const guild = requireGuild(_message)
    if (!guild) return

    const resolved = await resolveTarget(client, guild, args[0] ?? "", false)
    if (!resolved.ok) return replyError(_message, "400 Bad Request", `> *${resolved.error}*`)

    const { embeds, totalPages } = await renderWarningsPage(guild.id, resolved.target.id, 0)
    return _message.reply({
      embeds,
      components: [buildNavRow("warnings", guild.id, _message.author.id, resolved.target.id, 0, totalPages)],
    })
  },

  async handleInteraction(client: Client, interaction: import("discord.js").Interaction): Promise<boolean> {
    return handlePageNav(interaction, "warnings", renderWarningsPage)
  },
}
