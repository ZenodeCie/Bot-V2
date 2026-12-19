import { ApplicationCommandOptionType, type ChatInputCommandInteraction, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { findRole, logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { UI_ACCENT, uiEmbed, uiField, uiHint, uiLines } from "../../utils/ui.js"

export default {
  name: "role",
  description: "Ajoute ou retire un rôle à un membre (bascule si le mode est omis).",
  category: "moderation",
  aliases: ["giverole", "togglerole"],
  permissions: ["ManageRoles"],
  usage: "<@utilisateur|id> <@rôle|id|nom> [add|remove]",
  slash: [
    { name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: true },
    { name: "role", description: "Rôle", type: ApplicationCommandOptionType.Role, required: true },
    {
      name: "mode",
      description: "Ajouter ou retirer (bascule par défaut)",
      type: ApplicationCommandOptionType.String,
      required: false,
      choices: [
        { name: "Ajouter", value: "add" },
        { name: "Retirer", value: "remove" },
      ],
    },
  ],
  slashArgs: (i: ChatInputCommandInteraction) => [i.options.getUser("utilisateur")!.id, i.options.getRole("role")!.id, i.options.getString("mode") ?? ""],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("role", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? "")
    if (!resolved.ok || !resolved.target.member) return replyError(message, "400 Bad Request", `> *${resolved.ok ? "Membre introuvable." : resolved.error}*`)
    const member = resolved.target.member

    const last = (args[args.length - 1] ?? "").toLowerCase()
    const explicit = last === "add" || last === "remove" || last === "" ? last : null
    const roleArg = (explicit !== null ? args.slice(1, -1) : args.slice(1)).join(" ")
    const role = findRole(guild, roleArg || args[1] || "")
    if (!role) return replyError(message, "404 Not Found", "> *Rôle introuvable.*")
    if (role.managed || role.id === guild.id) return replyError(message, "400 Bad Request", "> *Ce rôle ne peut pas être attribué manuellement.*")

    const me = await guild.members.fetchMe()
    if (role.position >= me.roles.highest.position) return replyError(message, "403 Forbidden", "> *Ce rôle est au-dessus du rôle du bot.*")
    if (message.author.id !== guild.ownerId && role.position >= message.member!.roles.highest.position) {
      return replyError(message, "403 Forbidden", "> *Ce rôle est au-dessus de votre rôle le plus haut.*")
    }

    const add = explicit === "add" ? true : explicit === "remove" ? false : !member.roles.cache.has(role.id)
    try {
      if (add) await member.roles.add(role, `Par ${message.author.username}`)
      else await member.roles.remove(role, `Par ${message.author.username}`)
    } catch (error) {
      return replyError(message, "500 Internal Server Error", `> *Échec : \`${error instanceof Error ? error.message : String(error)}\`*`)
    }
    const title = add ? "Rôle ajouté" : "Rôle retiré"
    const body = uiLines("", uiField(null, "Membre", `<@${member.id}>`), uiField(null, "Rôle", `${role}`), uiHint(`Par ${message.author.username}`))
    await message.reply({ embeds: [uiEmbed(add ? "add" : "cancel", title, body, { color: UI_ACCENT.on })], allowedMentions: { parse: [] } })
    await logModEvent(client, guild.id, uiEmbed(add ? "add" : "cancel", title, body, { color: UI_ACCENT.neutral, timestamp: true }))
  },
}
