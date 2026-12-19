import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiField, uiLines } from "../../utils/ui.js"

const MOVES = { pierre: "🪨", feuille: "📄", ciseaux: "✂️" } as const
type Move = keyof typeof MOVES
const BEATS: Record<Move, Move> = { pierre: "ciseaux", feuille: "pierre", ciseaux: "feuille" }
const ALIASES: Record<string, Move> = { rock: "pierre", paper: "feuille", scissors: "ciseaux", p: "pierre", f: "feuille", c: "ciseaux" }

export default {
  name: "rps",
  description: "Pierre, feuille, ciseaux contre le bot.",
  category: "fun",
  aliases: ["pfc", "chifoumi"],
  permissions: [],
  usage: "<pierre|feuille|ciseaux>",
  slash: [
    {
      name: "coup",
      description: "Votre coup",
      type: ApplicationCommandOptionType.String,
      required: true,
      choices: [
        { name: "Pierre", value: "pierre" },
        { name: "Feuille", value: "feuille" },
        { name: "Ciseaux", value: "ciseaux" },
      ],
    },
  ],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("rps", message)
    const raw = (args[0] ?? "").toLowerCase()
    const player = (raw in MOVES ? raw : ALIASES[raw]) as Move | undefined
    if (!player) return replyError(message, "400 Bad Request", "> *Choisissez `pierre`, `feuille` ou `ciseaux`.*")
    const moves = Object.keys(MOVES) as Move[]
    const bot = moves[Math.floor(Math.random() * moves.length)]
    const result = player === bot ? "Égalité !" : BEATS[player] === bot ? "Vous gagnez !" : "Le bot gagne !"
    await message.reply({
      embeds: [uiEmbed("loop", result, uiLines("", uiField(null, "Vous", `${MOVES[player]} ${player}`), uiField(null, "Bot", `${MOVES[bot]} ${bot}`)), { color: colors.prime })],
    })
  },
}
