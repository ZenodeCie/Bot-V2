import { type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const MAX_LISTED = 60

export default {
  name: "roles",
  description: "Liste les rôles du serveur (du plus haut au plus bas).",
  category: "utils",
  aliases: ["rolelist", "listroles"],
  permissions: [],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("roles", message)
    const guild = requireGuild(message)
    if (!guild) return
    const roles = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id).sort((a, b) => b.position - a.position)
    const listed = roles.slice(0, MAX_LISTED).map((r) => `${r}`).join(" ")
    await message.reply({
      embeds: [
        uiEmbed("people", "Rôles du serveur", uiLines("", `> ${listed || "*Aucun rôle*"}`, roles.length > MAX_LISTED && uiHint(`… et ${roles.length - MAX_LISTED} autres`)), {
          subtitle: `${uiCode(roles.length)} rôles`,
          color: colors.prime,
        }),
      ],
      allowedMentions: { parse: [] },
    })
  },
}
