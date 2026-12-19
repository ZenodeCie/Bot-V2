import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const MAX_CHARS = 25

export default {
  name: "charinfo",
  description: "Affiche les points de code unicode d'un texte.",
  category: "utils",
  aliases: ["unicode", "chars"],
  permissions: [],
  usage: "<texte>",
  slash: [{ name: "texte", description: "Texte à analyser", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("charinfo", message)
    const chars = [...args.join(" ")]
    if (chars.length === 0) return replyError(message, "400 Bad Request", "> *Donnez un texte.*")
    const lines = chars.slice(0, MAX_CHARS).map((char) => {
      const code = char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")
      return `> ${uiCode(char === "`" ? "ˋ" : char)} · ${uiCode(`U+${code}`)}`
    })
    await message.reply({
      embeds: [uiEmbed("file", "Caractères", uiLines("", ...lines, chars.length > MAX_CHARS && uiHint(`${chars.length - MAX_CHARS} caractères non affichés`)), { color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
