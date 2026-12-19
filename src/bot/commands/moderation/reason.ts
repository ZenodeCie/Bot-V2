import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { logCommandUse, parseCaseIdArg, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { ModCase } from "../../utils/moderation/schema.js"
import { UI_ACCENT, uiCode, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

const MAX_REASON_LENGTH = 512

export default {
  name: "reason",
  description: "Modifie la raison d'une case de modération.",
  category: "moderation",
  aliases: ["editreason", "raison"],
  permissions: ["ManageMessages"],
  usage: "<id|CASE-000001> <nouvelle raison>",
  slash: [
    { name: "id", description: "ID de la case", type: ApplicationCommandOptionType.String, required: true },
    { name: "raison", description: "Nouvelle raison", type: ApplicationCommandOptionType.String, required: true },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("reason", message)
    const guild = requireGuild(message)
    if (!guild) return
    const caseId = parseCaseIdArg(args[0] ?? "")
    if (caseId === null) return replyError(message, "400 Bad Request", "> *ID de case invalide. Exemples : `125`, `#125`, `CASE-000125`.*")
    const reason = args.slice(1).join(" ").trim()
    if (!reason) return replyError(message, "400 Bad Request", "> *Indiquez la nouvelle raison.*")
    if (reason.length > MAX_REASON_LENGTH) return replyError(message, "400 Bad Request", `> *Raison limitée à ${MAX_REASON_LENGTH} caractères.*`)

    const c = await ModCase.findOne({ guildId: guild.id, caseId }).lean()
    if (!c) return replyError(message, "404 Not Found", "> *Case introuvable.*")
    if (c.moderatorId !== message.author.id && !message.member?.permissions.has("Administrator")) {
      return replyError(message, "403 Forbidden", "> *Seul l'auteur de la case ou un administrateur peut modifier sa raison.*")
    }
    await ModCase.updateOne({ guildId: guild.id, caseId }, { $set: { reason } })

    const body = uiLines("", uiField(null, "Case", uiCode(c.caseIdFormatted)), uiField(null, "Avant", c.reason), uiField(null, "Après", reason))
    await message.reply({ embeds: [uiEmbed("settings", "Raison modifiée", body, { color: UI_ACCENT.on })] })
    await logModEvent(client, guild.id, uiEmbed("settings", "Raison de case modifiée", uiLines(body, uiField(null, "Par", `<@${message.author.id}>`)), { timestamp: true }))
  },
}
