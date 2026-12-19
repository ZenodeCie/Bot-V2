import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { checkModerationTarget, extractReason, logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { UI_ACCENT, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

export default {
  name: "voicekick",
  description: "Déconnecte un membre du salon vocal.",
  category: "moderation",
  aliases: ["vkick", "disconnect"],
  permissions: ["MoveMembers"],
  usage: "<@utilisateur|id> [raison]",
  slash: [
    { name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: true },
    { name: "raison", description: "Raison", type: ApplicationCommandOptionType.String, required: false },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("voicekick", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? "")
    if (!resolved.ok || !resolved.target.member) return replyError(message, "400 Bad Request", `> *${resolved.ok ? "Membre introuvable." : resolved.error}*`)
    const member = resolved.target.member
    const channelId = member.voice.channelId
    if (!channelId) return replyError(message, "400 Bad Request", "> *Ce membre n'est pas en vocal.*")
    const me = await guild.members.fetchMe()
    const error = checkModerationTarget(message.member!, member, me)
    if (error) return replyError(message, "403 Forbidden", `> *${error}*`)

    const reason = extractReason(args, 1)
    try {
      await member.voice.disconnect(reason)
    } catch (err) {
      return replyError(message, "500 Internal Server Error", `> *Échec : \`${err instanceof Error ? err.message : String(err)}\`*`)
    }
    const body = uiLines("", uiField(null, "Membre", `<@${member.id}>`), uiField(null, "Salon", `<#${channelId}>`), uiField(null, "Raison", reason))
    await message.reply({ embeds: [uiEmbed("cancel", "Déconnecté du vocal", body, { color: UI_ACCENT.on })], allowedMentions: { parse: [] } })
    await logModEvent(client, guild.id, uiEmbed("cancel", "Déconnexion vocale", uiLines(body, uiField(null, "Modérateur", `<@${message.author.id}>`)), { timestamp: true }))
  },
}
