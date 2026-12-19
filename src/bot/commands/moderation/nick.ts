import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { checkModerationTarget, logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { UI_ACCENT, uiEmbed, uiField, uiHint, uiLines } from "../../utils/ui.js"

const MAX_NICK_LENGTH = 32

export default {
  name: "nick",
  description: "Change ou réinitialise le surnom d'un membre.",
  category: "moderation",
  aliases: ["nickname", "surnom", "setnick"],
  permissions: ["ManageNicknames"],
  usage: "<@utilisateur|id> [nouveau surnom]",
  slash: [
    { name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: true },
    { name: "surnom", description: "Nouveau surnom (vide = réinitialiser)", type: ApplicationCommandOptionType.String, required: false },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("nick", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? "")
    if (!resolved.ok || !resolved.target.member) return replyError(message, "400 Bad Request", `> *${resolved.ok ? "Membre introuvable." : resolved.error}*`)
    const member = resolved.target.member
    const nick = args.slice(1).join(" ").trim()
    if (nick.length > MAX_NICK_LENGTH) return replyError(message, "400 Bad Request", `> *Le surnom ne peut pas dépasser ${MAX_NICK_LENGTH} caractères.*`)

    if (member.id !== message.author.id) {
      const me = await guild.members.fetchMe()
      const error = checkModerationTarget(message.member!, member, me)
      if (error) return replyError(message, "403 Forbidden", `> *${error}*`)
    }
    if (!member.manageable) return replyError(message, "403 Forbidden", "> *Le bot ne peut pas modifier ce membre (hiérarchie des rôles).*")

    const before = member.nickname
    try {
      await member.setNickname(nick || null, `Par ${message.author.username}`)
    } catch (error) {
      return replyError(message, "500 Internal Server Error", `> *Échec : \`${error instanceof Error ? error.message : String(error)}\`*`)
    }
    const body = uiLines(
      "",
      uiField(null, "Membre", `<@${member.id}>`),
      uiField(null, "Avant", before ?? "*Aucun*"),
      uiField(null, "Après", nick || "*Réinitialisé*"),
      uiHint(`Par ${message.author.username}`)
    )
    await message.reply({ embeds: [uiEmbed("settings", "Surnom modifié", body, { color: UI_ACCENT.on })], allowedMentions: { parse: [] } })
    await logModEvent(client, guild.id, uiEmbed("settings", "Surnom modifié", body, { color: UI_ACCENT.neutral, timestamp: true }))
  },
}
