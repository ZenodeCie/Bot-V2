import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logCommandUse, findRole, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const MAX_LISTED = 40

export default {
  name: "inrole",
  description: "Liste les membres possédant un rôle.",
  category: "utils",
  aliases: ["members-of", "whohas"],
  permissions: [],
  usage: "<@rôle|id|nom>",
  slash: [{ name: "role", description: "Rôle", type: ApplicationCommandOptionType.Role, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("inrole", message)
    const guild = requireGuild(message)
    if (!guild) return
    const role = findRole(guild, args.join(" "))
    if (!role) return replyError(message, "404 Not Found", "> *Rôle introuvable.*")
    await guild.members.fetch().catch(() => undefined)
    const members = [...role.members.values()].sort((a, b) => a.displayName.localeCompare(b.displayName, "fr"))
    const listed = members.slice(0, MAX_LISTED).map((m) => `<@${m.id}>`).join(" ")
    const embed = uiEmbed(
      "people",
      `Membres de ${role.name}`,
      uiLines(
        "",
        members.length ? `> ${listed}` : uiHint("Aucun membre"),
        members.length > MAX_LISTED && uiHint(`… et ${members.length - MAX_LISTED} autres`)
      ),
      { subtitle: `${uiCode(members.length)} membre${members.length > 1 ? "s" : ""}`, color: role.color || null }
    )
    await message.reply({ embeds: [embed], allowedMentions: { parse: [] } })
  },
}
