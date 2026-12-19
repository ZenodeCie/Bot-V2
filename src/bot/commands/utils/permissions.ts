import { ApplicationCommandOptionType, PermissionFlagsBits, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild, resolveChannelIdFromArg, resolveTarget } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiHint, uiLines, uiSection } from "../../utils/ui.js"

const CHECKED: Array<[bigint, string]> = [
  [PermissionFlagsBits.Administrator, "Administrateur"],
  [PermissionFlagsBits.ViewChannel, "Voir le salon"],
  [PermissionFlagsBits.SendMessages, "Envoyer des messages"],
  [PermissionFlagsBits.EmbedLinks, "Intégrer des liens"],
  [PermissionFlagsBits.AttachFiles, "Joindre des fichiers"],
  [PermissionFlagsBits.AddReactions, "Ajouter des réactions"],
  [PermissionFlagsBits.MentionEveryone, "Mentionner @everyone"],
  [PermissionFlagsBits.ManageMessages, "Gérer les messages"],
  [PermissionFlagsBits.ManageChannels, "Gérer les salons"],
  [PermissionFlagsBits.ManageRoles, "Gérer les rôles"],
  [PermissionFlagsBits.KickMembers, "Expulser"],
  [PermissionFlagsBits.BanMembers, "Bannir"],
  [PermissionFlagsBits.ModerateMembers, "Exclure"],
  [PermissionFlagsBits.Connect, "Se connecter (vocal)"],
  [PermissionFlagsBits.Speak, "Parler (vocal)"],
  [PermissionFlagsBits.MoveMembers, "Déplacer des membres"],
]

export default {
  name: "permissions",
  description: "Affiche les permissions effectives d'un membre dans un salon.",
  category: "utils",
  aliases: ["perms", "permcheck"],
  permissions: ["ManageMessages"],
  usage: "[@utilisateur] [#salon]",
  slash: [
    { name: "utilisateur", description: "Membre (vous par défaut)", type: ApplicationCommandOptionType.User, required: false },
    { name: "salon", description: "Salon (actuel par défaut)", type: ApplicationCommandOptionType.Channel, required: false },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("permissions", message)
    const guild = requireGuild(message)
    if (!guild) return
    const channelArg = args.find((a) => resolveChannelIdFromArg(a) && a.startsWith("<#"))
    const userArg = args.find((a) => a !== channelArg) ?? message.author.id
    const resolved = await resolveTarget(client, guild, userArg)
    if (!resolved.ok || !resolved.target.member) return replyError(message, "400 Bad Request", `> *${resolved.ok ? "Membre introuvable." : resolved.error}*`)
    const channelId = channelArg ? resolveChannelIdFromArg(channelArg) : message.channelId
    const channel = channelId ? guild.channels.cache.get(channelId) : null
    if (!channel) return replyError(message, "404 Not Found", "> *Salon introuvable.*")

    const perms = channel.permissionsFor(resolved.target.member)
    const lines = CHECKED.map(([flag, label]) => `> ${perms.has(flag) ? "✅" : "❌"} ${label}`)
    const embed = uiEmbed(
      "pin",
      "Permissions",
      uiLines("", uiSection(null, `${resolved.target.username} dans #${channel.name}`), ...lines, "", uiHint("Permissions effectives (rôles + surcharges du salon)")),
      { subtitle: `<@${resolved.target.id}> · <#${channel.id}>`, color: colors.prime }
    )
    await message.reply({ embeds: [embed], allowedMentions: { parse: [] } })
  },
}
