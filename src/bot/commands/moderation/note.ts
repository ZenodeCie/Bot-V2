import { ApplicationCommandOptionType, type Client, type Message } from "discord.js"
import { logModEvent } from "../../utils/moderation/cases.js"
import { logCommandUse, replyError, requireGuild, resolveTarget } from "../../utils/moderation/helpers.js"
import { getUserNote, setUserNote } from "../../utils/moderation/notes.js"
import { UI_ACCENT, uiEmbed, uiField, uiHint, uiLines, uiQuote } from "../../utils/ui.js"

const MAX_NOTE_LENGTH = 1500

export default {
  name: "note",
  description: "Lit ou écrit la note interne d'un membre (visible du staff uniquement).",
  category: "moderation",
  aliases: ["notes", "modnote"],
  permissions: ["ManageMessages"],
  usage: "<@utilisateur|id> [texte]",
  slash: [
    { name: "utilisateur", description: "Membre", type: ApplicationCommandOptionType.User, required: true },
    { name: "texte", description: "Nouvelle note (vide = lire)", type: ApplicationCommandOptionType.String, required: false },
  ],

  async execute(client: Client, message: Message, args: string[]) {
    logCommandUse("note", message)
    const guild = requireGuild(message)
    if (!guild) return
    const resolved = await resolveTarget(client, guild, args[0] ?? "", false)
    if (!resolved.ok) return replyError(message, "400 Bad Request", `> *${resolved.error}*`)
    const target = resolved.target
    const text = args.slice(1).join(" ").trim()

    if (!text) {
      const note = await getUserNote(guild.id, target.id)
      const body = note
        ? uiLines("", uiQuote(note.content), uiHint(`Écrite par ${note.authorName} · modifiée par ${note.lastEditorName} <t:${Math.floor(note.updatedAt / 1000)}:R>`))
        : uiLines("", uiHint("Aucune note — ajoutez-en une avec `note @membre <texte>`"))
      return message.reply({ embeds: [uiEmbed("file", `Note de ${target.username}`, body, { subtitle: `<@${target.id}>` })], allowedMentions: { parse: [] } })
    }
    if (text.length > MAX_NOTE_LENGTH) return replyError(message, "400 Bad Request", `> *La note est limitée à ${MAX_NOTE_LENGTH} caractères.*`)

    await setUserNote(guild.id, target.id, text, message.author.id, message.author.username)
    const body = uiLines("", uiField(null, "Membre", `<@${target.id}>`), uiQuote(text))
    await message.reply({ embeds: [uiEmbed("check", "Note enregistrée", body, { color: UI_ACCENT.on })], allowedMentions: { parse: [] } })
    await logModEvent(client, guild.id, uiEmbed("file", "Note de modération", uiLines(body, uiField(null, "Auteur", `<@${message.author.id}>`)), { timestamp: true }))
  },
}
