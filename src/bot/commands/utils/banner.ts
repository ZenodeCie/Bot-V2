import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { uiEmbed } from "../../utils/ui.js"

export default {
  name: "banner",
  description: "Affiche la bannière de profil d'un membre.",
  category: "utils",
  aliases: ["banniere"],
  permissions: [],
  usage: "[@utilisateur|id]",
  slash: [{ name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: false }],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("banner", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? message.author.id, false)
    if (!resolved.ok) return replyError(message, "400 Bad Request", `> *${resolved.error}*`)

    const user = await client.users.fetch(resolved.target.id, { force: true }).catch(() => null)
    if (!user) return replyError(message, "404 Not Found", "> *Utilisateur introuvable.*")
    const url = user.bannerURL({ size: 4096 })
    if (!url) {
      const accent = user.hexAccentColor
      return replyError(
        message,
        "404 Not Found",
        `> *${user.username} n'a pas de bannière.*${accent ? `\n> *Couleur de profil : \`${accent}\`*` : ""}`
      )
    }
    const embed = uiEmbed("people", `Bannière de ${user.globalName ?? user.username}`, "", { color: colors.prime }).setImage(url)
    await message.reply({ embeds: [embed] })
  },
}
