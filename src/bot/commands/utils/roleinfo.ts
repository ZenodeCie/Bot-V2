import { ApplicationCommandOptionType, PermissionFlagsBits, type Client, type Message } from "discord.js"
import { logCommandUse, findRole, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines, uiSection, uiYesNo } from "../../utils/ui.js"

const KEY_PERMISSIONS: Array<[bigint, string]> = [
  [PermissionFlagsBits.Administrator, "Administrateur"],
  [PermissionFlagsBits.ManageGuild, "Gérer le serveur"],
  [PermissionFlagsBits.ManageRoles, "Gérer les rôles"],
  [PermissionFlagsBits.ManageChannels, "Gérer les salons"],
  [PermissionFlagsBits.BanMembers, "Bannir"],
  [PermissionFlagsBits.KickMembers, "Expulser"],
  [PermissionFlagsBits.ModerateMembers, "Exclure"],
  [PermissionFlagsBits.ManageMessages, "Gérer les messages"],
  [PermissionFlagsBits.MentionEveryone, "Mentionner @everyone"],
]

export default {
  name: "roleinfo",
  description: "Affiche la fiche d'un rôle.",
  category: "utils",
  aliases: ["ri", "role-info"],
  permissions: [],
  usage: "<@rôle|id|nom>",
  slash: [{ name: "role", description: "Rôle", type: ApplicationCommandOptionType.Role, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("roleinfo", message)
    const guild = requireGuild(message)
    if (!guild) return
    const role = findRole(guild, args.join(" "))
    if (!role) return replyError(message, "404 Not Found", "> *Rôle introuvable. Utilisez une mention, un ID ou le nom exact.*")

    const perms = KEY_PERMISSIONS.filter(([flag]) => role.permissions.has(flag)).map(([, label]) => uiCode(label))
    const created = Math.floor(role.createdTimestamp / 1000)
    const embed = uiEmbed(
      "people",
      role.name,
      uiLines(
        "",
        uiField(null, "Mention", `${role}`),
        uiField(null, "Couleur", uiCode(role.hexColor)),
        uiField(null, "Membres (en cache)", uiCode(role.members.size)),
        uiField(null, "Position", uiCode(role.position)),
        uiField(null, "Créé", `<t:${created}:D> · <t:${created}:R>`),
        "",
        uiSection("cog", "Options"),
        uiField(null, "Affiché séparément", uiYesNo(role.hoist)),
        uiField(null, "Mentionnable", uiYesNo(role.mentionable)),
        uiField(null, "Géré par une intégration", uiYesNo(role.managed)),
        "",
        uiSection("pin", "Permissions clés"),
        perms.length ? `> ${perms.join(" ")}` : "> *Aucune*"
      ),
      { subtitle: `ID ${role.id}`, color: role.color || null }
    )
    const icon = role.iconURL({ size: 256 })
    if (icon) embed.setThumbnail(icon)
    await message.reply({ embeds: [embed], allowedMentions: { parse: [] } })
  },
}
