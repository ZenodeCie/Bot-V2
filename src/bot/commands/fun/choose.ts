import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError } from "../../utils/moderation/helpers.js"
import { uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

export default {
  name: "choose",
  description: "Choisit au hasard parmi des options séparées par | ou des virgules.",
  category: "fun",
  aliases: ["choisir", "pick"],
  permissions: [],
  usage: "<option 1 | option 2 | ...>",
  slash: [{ name: "options", description: "Options séparées par | ou ,", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("choose", message)
    const raw = args.join(" ")
    const options = raw.split(raw.includes("|") ? "|" : ",").map((o) => o.trim()).filter(Boolean)
    if (options.length < 2) return replyError(message, "400 Bad Request", "> *Donnez au moins deux options : `pizza | sushi | burger`.*")
    const pick = options[Math.floor(Math.random() * options.length)]
    await message.reply({
      embeds: [uiEmbed("check", "Mon choix", uiLines("", `## ${pick.slice(0, 200)}`, uiHint(`Parmi ${options.length} options`)), { color: colors.prime })],
      allowedMentions: { parse: [] },
    })
  },
}
