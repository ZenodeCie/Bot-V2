import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { checkModerationTarget, logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { decancerName } from "../../utils/moderation/names.js"
import { UI_ACCENT, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

export default {
  name: "decancer",
  description: "Rend lisible le pseudo d'un membre (caractères fantaisie, zalgo, invisibles).",
  category: "moderation",
  aliases: ["cleanname", "normalize"],
  permissions: ["ManageNicknames"],
  usage: "<@utilisateur|id>",
  slash: [{ name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: true }],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("decancer", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? "")
    if (!resolved.ok || !resolved.target.member) return replyError(message, "400 Bad Request", `> *${resolved.ok ? "Membre introuvable." : resolved.error}*`)
    const member = resolved.target.member
    const me = await guild.members.fetchMe()
    const error = checkModerationTarget(message.member!, member, me)
    if (error) return replyError(message, "403 Forbidden", `> *${error}*`)

    const before = member.displayName
    const after = decancerName(before)
    if (after === before) return replyError(message, "400 Bad Request", "> *Ce pseudo est déjà lisible.*")
    try {
      await member.setNickname(after, `Decancer par ${message.author.username}`)
    } catch (err) {
      return replyError(message, "500 Internal Server Error", `> *Échec : \`${err instanceof Error ? err.message : String(err)}\`*`)
    }
    const body = uiLines("", uiField(null, "Membre", `<@${member.id}>`), uiField(null, "Avant", before), uiField(null, "Après", after))
    await message.reply({ embeds: [uiEmbed("settings", "Pseudo normalisé", body, { color: UI_ACCENT.on })], allowedMentions: { parse: [] } })
    await logModEvent(client, guild.id, uiEmbed("settings", "Decancer", uiLines(body, uiField(null, "Par", `<@${message.author.id}>`)), { timestamp: true }))
  },
}
