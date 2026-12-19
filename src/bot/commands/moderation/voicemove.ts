import { ApplicationCommandOptionType, ChannelType, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { logCommandUse, replyError, requireGuild, resolveChannelIdFromArg, resolveTarget } from "../../utils/moderation/helpers.js"
import { UI_ACCENT, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

export default {
  name: "voicemove",
  description: "Déplace un membre (ou tout un salon avec « all ») vers un autre salon vocal.",
  category: "moderation",
  aliases: ["vmove", "move"],
  permissions: ["MoveMembers"],
  usage: "<@utilisateur|id|all> <#salon vocal>",
  slash: [
    { name: "cible", description: "Membre, ou « all » pour tout votre salon actuel", type: ApplicationCommandOptionType.String, required: true },
    { name: "salon", description: "Salon vocal de destination", type: ApplicationCommandOptionType.Channel, required: true },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("voicemove", message)
    const guild = requireGuild(message)
    if (!guild) return
    const destId = resolveChannelIdFromArg(args[1] ?? "")
    const dest = destId ? guild.channels.cache.get(destId) : null
    if (!dest || (dest.type !== ChannelType.GuildVoice && dest.type !== ChannelType.GuildStageVoice)) {
      return replyError(message, "400 Bad Request", "> *Salon vocal de destination invalide.*")
    }

    const members =
      (args[0] ?? "").toLowerCase() === "all"
        ? [...(message.member?.voice.channel?.members.values() ?? [])]
        : await (async () => {
            const resolved = await resolveTarget(client, guild, args[0] ?? "")
            return resolved.ok && resolved.target.member ? [resolved.target.member] : []
          })()
    const inVoice = members.filter((m) => m.voice.channelId && m.voice.channelId !== dest.id)
    if (inVoice.length === 0) return replyError(message, "400 Bad Request", "> *Aucun membre en vocal à déplacer.*")

    let moved = 0
    for (const member of inVoice) {
      if (await member.voice.setChannel(dest.id, `Par ${message.author.username}`).then(() => true, () => false)) moved++
    }
    const body = uiLines("", uiField(null, "Déplacés", `${moved}/${inVoice.length}`), uiField(null, "Vers", `<#${dest.id}>`))
    await message.reply({ embeds: [uiEmbed("loop", "Membres déplacés", body, { color: UI_ACCENT.on })] })
    await logModEvent(client, guild.id, uiEmbed("loop", "Déplacement vocal", uiLines(body, uiField(null, "Modérateur", `<@${message.author.id}>`)), { timestamp: true }))
  },
}
