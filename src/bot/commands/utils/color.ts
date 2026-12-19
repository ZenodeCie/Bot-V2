import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines } from "../../utils/ui.js"

export default {
  name: "color",
  description: "Affiche un aperçu d'une couleur hexadécimale.",
  category: "utils",
  aliases: ["colour", "couleur", "hex"],
  permissions: [],
  usage: "<#rrggbb>",
  slash: [{ name: "hex", description: "Couleur (#5865f2)", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("color", message)
    const match = /^#?([0-9a-f]{6})$/i.exec((args[0] ?? "").trim())
    if (!match) return replyError(message, "400 Bad Request", "> *Couleur invalide. Exemple : `#5865f2`.*")
    const hex = match[1].toLowerCase()
    const value = parseInt(hex, 16)
    const [r, g, b] = [value >> 16, (value >> 8) & 0xff, value & 0xff]
    const embed = uiEmbed(
      "settings",
      `#${hex}`,
      uiLines("", uiField(null, "RGB", uiCode(`${r}, ${g}, ${b}`)), uiField(null, "Décimal", uiCode(value))),
      { color: value }
    ).setThumbnail(`https://singlecolorimage.com/get/${hex}/128x128`)
    await message.reply({ embeds: [embed] })
  },
}
