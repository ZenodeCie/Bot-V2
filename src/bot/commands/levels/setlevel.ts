import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { setMemberXp } from "../../utils/levels/engine.js"
import { MAX_LEVEL, totalXpForLevel } from "../../utils/levels/schema.js"
import { logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { UI_ACCENT, uiCode, uiEmbed, uiField, uiHint, uiLines } from "../../utils/ui.js"

export default {
  name: "setlevel",
  description: "Fixe le niveau d'un membre (XP au début du niveau).",
  category: "levels",
  aliases: ["lvlset", "niveauset"],
  permissions: ["ManageGuild"],
  usage: "<@utilisateur|id> <niveau>",
  slash: [
    { name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: true },
    { name: "niveau", description: "Nouveau niveau", type: ApplicationCommandOptionType.Integer, required: true, minValue: 0 },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("setlevel", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? "")
    if (!resolved.ok || !resolved.target.member) return replyError(message, "400 Bad Request", `> *${resolved.ok ? "Membre introuvable." : resolved.error}*`)
    const amount = Number(args[1])
    if (!Number.isInteger(amount) || amount < 0) return replyError(message, "400 Bad Request", "> *Indiquez un nombre entier positif.*")

    const member = resolved.target.member
    const { before, after } = await setMemberXp(member, totalXpForLevel(Math.min(amount, MAX_LEVEL)))
    await message.reply({
      embeds: [
        uiEmbed(
          "people",
          "Niveau modifié",
          uiLines(
            "",
            uiField(null, "Membre", `<@${member.id}>`),
            uiField(null, "XP", `${uiCode(before.xp)} → ${uiCode(after.xp)}`),
            uiField(null, "Niveau", `${uiCode(before.level)} → ${uiCode(after.level)}`),
            uiHint("Rôles de récompense resynchronisés")
          ),
          { color: UI_ACCENT.on }
        ),
      ],
      allowedMentions: { parse: [] },
    })
  },
}
