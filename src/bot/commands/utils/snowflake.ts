import { ApplicationCommandOptionType, SnowflakeUtil, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

export default {
  name: "snowflake",
  description: "Donne la date de création d'un ID Discord.",
  category: "utils",
  aliases: ["sf", "idinfo"],
  permissions: [],
  usage: "<id>",
  slash: [{ name: "id", description: "ID Discord", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("snowflake", message)
    const id = (args[0] ?? "").replace(/\D/g, "")
    if (!/^\d{17,20}$/.test(id)) return replyError(message, "400 Bad Request", "> *ID invalide (17 à 20 chiffres).*")
    const { timestamp, workerId, processId, increment } = SnowflakeUtil.deconstruct(id)
    const ts = Math.floor(Number(timestamp) / 1000)
    const embed = uiEmbed(
      "loop",
      "Snowflake",
      uiLines(
        "",
        uiField(null, "ID", uiCode(id)),
        uiField(null, "Créé", `<t:${ts}:F> · <t:${ts}:R>`),
        uiField(null, "Worker / process / incrément", uiCode(`${workerId} / ${processId} / ${increment}`))
      ),
      { color: colors.prime }
    )
    await message.reply({ embeds: [embed] })
  },
}
