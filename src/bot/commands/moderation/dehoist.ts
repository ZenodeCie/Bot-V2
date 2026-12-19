import { type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { logCommandUse, requireGuild } from "../../utils/moderation/helpers.js"
import { dehoistName, isHoisted } from "../../utils/moderation/names.js"
import { UI_ACCENT, uiCode, uiEmbed, uiField, uiHint, uiLines } from "../../utils/ui.js"

const MAX_PER_RUN = 100
const DELAY_MS = 750

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default {
  name: "dehoist",
  description: "Retire les caractères placés en tête des pseudos pour remonter dans la liste.",
  category: "moderation",
  aliases: ["unhoist"],
  permissions: ["ManageNicknames"],
  usage: "",

  async execute(client: Client, message: Message) {
    logCommandUse("dehoist", message)
    const guild = requireGuild(message)
    if (!guild) return
    const members = await guild.members.fetch().catch(() => guild.members.cache)
    const targets = [...members.values()].filter((m) => !m.user.bot && m.manageable && isHoisted(m.displayName))
    if (targets.length === 0) {
      return message.reply({ embeds: [uiEmbed("check", "Aucun pseudo à corriger", "", { color: UI_ACCENT.on })] })
    }

    const batch = targets.slice(0, MAX_PER_RUN)
    const progress = await message.reply({
      embeds: [uiEmbed("loop", "Correction en cours…", uiLines("", uiField(null, "Pseudos", uiCode(batch.length)), uiHint("Une modification toutes les 0,75 s pour respecter les limites Discord")))],
    })
    let done = 0
    for (const member of batch) {
      if (await member.setNickname(dehoistName(member.displayName), `Dehoist par ${message.author.username}`).then(() => true, () => false)) done++
      await sleep(DELAY_MS)
    }
    const body = uiLines(
      "",
      uiField(null, "Corrigés", uiCode(`${done}/${batch.length}`)),
      targets.length > batch.length && uiHint(`${targets.length - batch.length} restants : relancez la commande`)
    )
    await progress.edit({ embeds: [uiEmbed("check", "Pseudos corrigés", body, { color: UI_ACCENT.on })] }).catch(() => undefined)
    await logModEvent(client, guild.id, uiEmbed("settings", "Dehoist", uiLines(body, uiField(null, "Par", `<@${message.author.id}>`)), { timestamp: true }))
  },
}
