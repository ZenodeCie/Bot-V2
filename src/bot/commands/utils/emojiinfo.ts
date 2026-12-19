import { ApplicationCommandOptionType, ButtonBuilder, ButtonStyle, ActionRowBuilder, type Client, type Message } from "discord.js"
import { colors } from "../../config.js"
import { logCommandUse, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiField, uiLines, uiYesNo } from "../../utils/ui.js"

export default {
  name: "emojiinfo",
  description: "Affiche les détails d'un emoji personnalisé.",
  category: "utils",
  aliases: ["ei", "emoji-info"],
  permissions: [],
  usage: "<emoji>",
  slash: [{ name: "emoji", description: "Emoji personnalisé", type: ApplicationCommandOptionType.String, required: true }],

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("emojiinfo", message)
    const guild = requireGuild(message)
    if (!guild) return
    const match = /<(a?):(\w{2,32}):(\d{17,20})>/.exec(args.join(" "))
    if (!match) return replyError(message, "400 Bad Request", "> *Donnez un emoji personnalisé (pas un emoji unicode).*")
    const [, animatedFlag, name, id] = match
    const animated = animatedFlag === "a"
    const url = `https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "png"}?size=256`
    const local = guild.emojis.cache.get(id)
    const created = Math.floor(Number((BigInt(id) >> 22n) + 1420070400000n) / 1000)
    const embed = uiEmbed(
      "add",
      `:${name}:`,
      uiLines(
        "",
        uiField(null, "ID", uiCode(id)),
        uiField(null, "Animé", uiYesNo(animated)),
        uiField(null, "De ce serveur", uiYesNo(Boolean(local))),
        uiField(null, "Créé", `<t:${created}:D> · <t:${created}:R>`),
        uiField(null, "Code", uiCode(`<${animated ? "a" : ""}:${name}:${id}>`))
      ),
      { color: colors.prime }
    ).setThumbnail(url)
    await message.reply({
      embeds: [embed],
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setLabel("Ouvrir l'image").setStyle(ButtonStyle.Link).setURL(url))],
    })
  },
}
