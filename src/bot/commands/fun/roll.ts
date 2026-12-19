import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const MAX_DICE = 50
const MAX_FACES = 1000

export default {
  name: "roll",
  description: "Lance des dés (ex : 2d6, d20, 3d8+2).",
  category: "fun",
  aliases: ["dice", "de", "des"],
  permissions: [],
  usage: "[NdM[+X]]",
  slash: [{ name: "des", description: "Notation (2d6, d20, 3d8+2)", type: ApplicationCommandOptionType.String, required: false }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("roll", message)
    const notation = (args.join("") || "1d6").toLowerCase()
    const match = /^(\d*)d(\d+)([+-]\d+)?$/.exec(notation)
    if (!match) return replyError(message, "400 Bad Request", "> *Notation invalide. Exemples : `d20`, `2d6`, `3d8+2`.*")
    const count = Number(match[1] || 1)
    const faces = Number(match[2])
    const modifier = Number(match[3] ?? 0)
    if (count < 1 || count > MAX_DICE || faces < 2 || faces > MAX_FACES) {
      return replyError(message, "400 Bad Request", `> *Entre 1 et ${MAX_DICE} dés, de 2 à ${MAX_FACES} faces.*`)
    }
    const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * faces))
    const total = rolls.reduce((sum, value) => sum + value, 0) + modifier
    const embed = uiEmbed(
      "loop",
      `Lancer ${notation}`,
      uiLines("", `## ${total}`, count > 1 || modifier ? uiHint(`${rolls.map((r) => uiCode(r)).join(" + ")}${modifier ? ` ${modifier > 0 ? "+" : "−"} ${Math.abs(modifier)}` : ""}`) : null),
      { color: colors.prime }
    )
    await message.reply({ embeds: [embed] })
  },
}
