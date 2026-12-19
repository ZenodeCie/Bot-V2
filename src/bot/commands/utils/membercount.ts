import { type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines, uiProgress } from "../../utils/ui.js"

export default {
  name: "membercount",
  description: "Affiche le nombre de membres (humains, bots, en ligne).",
  category: "utils",
  aliases: ["mc", "members"],
  permissions: [],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("membercount", message)
    const guild = requireGuild(message)
    if (!guild) return
    const members = await guild.members.fetch().catch(() => guild.members.cache)
    const bots = members.filter((m) => m.user.bot).size
    const humans = members.size - bots
    const online = members.filter((m) => !m.user.bot && m.presence && m.presence.status !== "offline").size

    const embed = uiEmbed(
      "people",
      "Membres",
      uiLines(
        "",
        `## ${guild.memberCount.toLocaleString("fr-FR")}`,
        uiField(null, "Humains", uiCode(humans)),
        uiField(null, "Bots", uiCode(bots)),
        uiField(null, "En ligne", uiCode(online)),
        `> ${uiProgress(online, Math.max(humans, 1))}`
      ),
      { subtitle: guild.name, color: colors.prime }
    )
    await message.reply({ embeds: [embed] })
  },
}
