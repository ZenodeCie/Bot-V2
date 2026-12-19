import { ApplicationCommandOptionType, ButtonBuilder, ButtonStyle, ActionRowBuilder, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { uiEmbed } from "../../utils/ui.js"

export default {
  name: "avatar",
  description: "Affiche l'avatar d'un membre en grand.",
  category: "utils",
  aliases: ["av", "pp", "pfp"],
  permissions: [],
  usage: "[@utilisateur|id]",
  slash: [{ name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: false }],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("avatar", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? message.author.id, false)
    if (!resolved.ok) return replyError(message, "400 Bad Request", `> *${resolved.error}*`)

    const user = await client.users.fetch(resolved.target.id).catch(() => null)
    if (!user) return replyError(message, "404 Not Found", "> *Utilisateur introuvable.*")
    const globalUrl = user.displayAvatarURL({ size: 4096 })
    const guildUrl = resolved.target.member?.avatarURL({ size: 4096 }) ?? null

    const embed = uiEmbed("people", `Avatar de ${user.globalName ?? user.username}`, "", {
      subtitle: guildUrl ? "Avatar de serveur affiché · avatar global via le bouton" : `<@${user.id}>`,
      color: colors.prime,
    }).setImage(guildUrl ?? globalUrl)

    const buttons = [new ButtonBuilder().setLabel("Avatar global").setStyle(ButtonStyle.Link).setURL(globalUrl)]
    if (guildUrl) buttons.push(new ButtonBuilder().setLabel("Avatar de serveur").setStyle(ButtonStyle.Link).setURL(guildUrl))
    await message.reply({
      embeds: [embed],
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(buttons)],
      allowedMentions: { parse: [] },
    })
  },
}
