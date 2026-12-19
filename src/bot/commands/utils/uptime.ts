import { type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import formatTime from "../../utils/formatTime.js"
import { logCommandUse } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

export default {
  name: "uptime",
  description: "Depuis combien de temps le bot est en ligne.",
  category: "utils",
  aliases: ["up", "enligne"],
  permissions: [],
  usage: "",

  async execute(client: Client, message: Message) {
    logCommandUse("uptime", message)
    const uptime = client.uptime ?? 0
    const since = Math.floor((Date.now() - uptime) / 1000)
    await message.reply({
      embeds: [
        uiEmbed("check", "En ligne", uiLines("", uiField(null, "Depuis", `<t:${since}:F> · <t:${since}:R>`), uiField(null, "Durée", uiCode(formatTime(uptime)))), {
          color: colors.prime,
        }),
      ],
    })
  },
}
