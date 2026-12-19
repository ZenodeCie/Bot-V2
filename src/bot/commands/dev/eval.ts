import type { Client, Message } from "discord.js"
import { ApplicationCommandOptionType, MessageFlags } from "discord.js"
import util from "node:util"
import buildErrorEmbed from "../../utils/errorEmbed.js"
import { redactSecrets } from "../../utils/devGuard.js"
import { slashInteractionOf } from "../../utils/slash.js"

const MAX_CODE_LENGTH = 4_000
const MAX_OUTPUT_LENGTH = 1_900
const EVAL_TIMEOUT_MS = 15_000

/** `DISABLE_EVAL=true` dans le .env coupe complètement la commande (recommandé en production). */
function evalDisabled(): boolean {
  return /^(1|true|yes)$/i.test(process.env.DISABLE_EVAL ?? "")
}

function clip(text: string): string {
  return text.length > MAX_OUTPUT_LENGTH ? `${text.slice(0, MAX_OUTPUT_LENGTH - 3)}...` : text
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Délai dépassé (${EVAL_TIMEOUT_MS / 1000} s)`)), EVAL_TIMEOUT_MS)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

export default {
  name: "eval",
  description: "Évalue du code JavaScript. [DÉVELOPPEURS]",
  category: "dev",
  aliases: ["e", "evaluate", "js"],
  permissions: [],
  access: "developer" as const,
  usage: "<code>",
  slash: [
    { name: "code", description: "Code JavaScript à évaluer", type: ApplicationCommandOptionType.String, required: true },
  ],

  async execute(_client: Client, _message: Message, args: string[] = []) {
    const interaction = slashInteractionOf(_message)
    /** En slash, la réponse est éphémère : le résultat n'est jamais visible du salon. */
    const respond = (payload: { content?: string; embeds?: ReturnType<typeof buildErrorEmbed>[] }) =>
      interaction
        ? interaction.reply({ ...payload, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } })
        : _message.reply({ ...payload, allowedMentions: { parse: [] } })

    if (evalDisabled()) {
      return respond({ embeds: [buildErrorEmbed("403 Forbidden", "> *`eval` est désactivé sur cette instance (`DISABLE_EVAL`).*")] })
    }

    const code = args.length ? args.join(" ") : _message.content.split(" ").slice(1).join(" ")
    if (!code) return respond({ content: "> *Veuillez fournir du code à évaluer.*" })
    if (code.length > MAX_CODE_LENGTH) return respond({ content: `> *Code limité à ${MAX_CODE_LENGTH} caractères.*` })

    console.warn(`[Security] eval executed (${code.length} chars) by ${_message.author.tag} (${_message.author.id})`)

    const output: string[] = []
    const capture =
      (level: "log" | "info" | "warn" | "error" | "debug") =>
      (...values: unknown[]) => {
        console[level](...values.map((value) => (typeof value === "string" ? redactSecrets(value, _client) : value)))
        output.push(util.format(...values))
      }
    const evalConsole = { log: capture("log"), info: capture("info"), warn: capture("warn"), error: capture("error"), debug: capture("debug") }

    try {
      const result = await withTimeout(
        Promise.resolve(eval(`(async (console, _message) => { ${code} })(evalConsole, _message)`) as Promise<unknown>)
      )
      const parts = [...output]
      if (result !== undefined) parts.push(util.format(result))
      const text = parts.length ? redactSecrets(parts.join("\n"), _client) : "Code exécuté avec succès, mais aucune valeur de retour."
      return respond({ content: `\`\`\`js\n${clip(text).replace(/```/g, "ˋˋˋ")}\n\`\`\`` })
    } catch (error) {
      const text = redactSecrets(error instanceof Error ? error.message : String(error), _client)
      return respond({ embeds: [buildErrorEmbed("500 Internal Server Error", `\`\`\`ansi\n\x1b[31m${clip(text)}\x1b[0m\n\`\`\``)] })
    }
  },
}
