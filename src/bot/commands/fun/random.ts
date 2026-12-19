import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

export default {
  name: "random",
  description: "Tire un nombre aléatoire dans un intervalle.",
  category: "fun",
  aliases: ["rand", "rng"],
  permissions: [],
  usage: "[min] <max>",
  slash: [
    { name: "max", description: "Maximum", type: ApplicationCommandOptionType.Integer, required: true },
    { name: "min", description: "Minimum (défaut 1)", type: ApplicationCommandOptionType.Integer, required: false },
  ],
  slashArgs: (i: import("discord.js").ChatInputCommandInteraction) => [String(i.options.getInteger("min") ?? 1), String(i.options.getInteger("max"))],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("random", message)
    const numbers = args.map(Number).filter((n) => Number.isInteger(n))
    const [min, max] = numbers.length >= 2 ? [numbers[0], numbers[1]] : [1, numbers[0] ?? 100]
    if (min >= max || Math.abs(max - min) > Number.MAX_SAFE_INTEGER) return replyError(message, "400 Bad Request", "> *Intervalle invalide. Exemple : `random 1 100`.*")
    const value = min + Math.floor(Math.random() * (max - min + 1))
    await message.reply({ embeds: [uiEmbed("loop", "Nombre aléatoire", uiLines("", `## ${value}`, uiHint(`Entre ${min} et ${max}`)), { color: colors.prime })] })
  },
}
