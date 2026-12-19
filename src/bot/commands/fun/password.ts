import { randomInt } from "node:crypto"
import { ApplicationCommandOptionType, MessageFlags, type Client, type Message } from "discord.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { slashInteractionOf } from "../../utils/slash.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+"
const MIN_LENGTH = 8
const MAX_LENGTH = 64

export default {
  name: "password",
  description: "Génère un mot de passe aléatoire (réponse visible par vous seul en slash).",
  category: "fun",
  aliases: ["pwd", "mdp"],
  permissions: [],
  usage: "[longueur 8-64]",
  slash: [{ name: "longueur", description: "Longueur (8 à 64)", type: ApplicationCommandOptionType.Integer, required: false, minValue: MIN_LENGTH, maxValue: MAX_LENGTH }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("password", message)
    const length = Number(args[0] ?? 20)
    if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
      return replyError(message, "400 Bad Request", `> *Longueur entre ${MIN_LENGTH} et ${MAX_LENGTH}.*`)
    }
    const password = Array.from({ length }, () => CHARSET[randomInt(CHARSET.length)]).join("")
    const embed = uiEmbed("settings", "Mot de passe", uiLines("", `> ${uiCode(password)}`, uiHint("Généré localement, jamais enregistré")))
    const interaction = slashInteractionOf(message)
    if (interaction) return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral })
    try {
      await message.author.send({ embeds: [embed] })
      await message.reply({ content: "> *Mot de passe envoyé en message privé.*" })
    } catch {
      await message.reply({ content: "> *Impossible de vous écrire en privé : utilisez `/fun password` pour une réponse privée.*" })
    }
  },
}
