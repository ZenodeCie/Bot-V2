import { ApplicationCommandOptionType, type ChatInputCommandInteraction, type Client, type Message } from "discord.js"
import { CARD_ACTION_LABELS, DURATION_LIMITS } from "../../utils/moderation/apply.js"
import { logCommandUse, replyError, requireGuild } from "../../utils/moderation/helpers.js"
import { ModerationConfig, getModerationConfig, type WarnEscalationRule } from "../../utils/moderation/schema.js"
import {
  ESCALATION_ACTIONS,
  MAX_ESCALATION_RULES,
  MAX_WARN_EXPIRY_DAYS,
  TIMED_ESCALATION_ACTIONS,
  describeRule,
} from "../../utils/moderation/warnPolicy.js"
import parseTime from "../../utils/parseTime.js"
import { UI_ACCENT, uiCode, uiEmbed, uiField, uiHint, uiLines, uiSection } from "../../utils/ui.js"

const MAX_WARN_COUNT = 50

const ACTION_ALIASES: Record<string, WarnEscalationRule["action"]> = {
  timeout: "TIMEOUT",
  mute: "MUTE",
  tempmute: "TEMPMUTE",
  kick: "KICK",
  tempban: "TEMPBAN",
  ban: "BAN",
}

function summary(rules: WarnEscalationRule[], expiryDays: number): string {
  return uiLines(
    "",
    uiField(null, "Expiration", expiryDays > 0 ? uiCode(`${expiryDays} jours`) : "*Jamais*"),
    "",
    uiSection("power", `Escalade ${uiCode(rules.length)}`),
    rules.length ? rules.map((r) => `> ${describeRule(r)}`).join("\n") : uiHint("Aucune règle"),
    "",
    uiHint("warnconfig add <nb> <action> [durée] · remove <nb> · expiry <jours> · reset")
  )
}

export default {
  name: "warnconfig",
  description: "Configure l'expiration des avertissements et les sanctions automatiques (escalade).",
  category: "moderation",
  aliases: ["warnsettings", "escalade"],
  permissions: ["ManageGuild"],
  usage: "[add <nb> <action> [durée] | remove <nb> | expiry <jours> | reset]",
  slash: [
    {
      name: "mode",
      description: "Action (vide = afficher)",
      type: ApplicationCommandOptionType.String,
      required: false,
      choices: [
        { name: "Ajouter une règle", value: "add" },
        { name: "Retirer une règle", value: "remove" },
        { name: "Expiration (jours)", value: "expiry" },
        { name: "Tout réinitialiser", value: "reset" },
      ],
    },
    { name: "nombre", description: "Nombre d'avertissements, ou jours pour l'expiration", type: ApplicationCommandOptionType.Integer, required: false, minValue: 0 },
    {
      name: "sanction",
      description: "Sanction appliquée",
      type: ApplicationCommandOptionType.String,
      required: false,
      choices: ESCALATION_ACTIONS.map((action) => ({ name: CARD_ACTION_LABELS[action], value: action.toLowerCase() })),
    },
    { name: "duree", description: "Durée pour timeout / tempmute / tempban (ex : 1h, 7d)", type: ApplicationCommandOptionType.String, required: false },
  ],
  slashArgs: (i: ChatInputCommandInteraction) =>
    [i.options.getString("mode"), i.options.getInteger("nombre"), i.options.getString("sanction"), i.options.getString("duree")]
      .filter((v) => v !== null && v !== undefined)
      .map(String),

  async execute(_client: Client, message: Message, args: string[]) {
    logCommandUse("warnconfig", message)
    const guild = requireGuild(message)
    if (!guild) return
    const config = await getModerationConfig(guild.id)
    let rules = [...config.warnEscalation]
    let expiry = config.warnExpiryDays
    const mode = (args[0] ?? "").toLowerCase()

    if (mode === "add") {
      const count = Number(args[1])
      const action = ACTION_ALIASES[(args[2] ?? "").toLowerCase()]
      if (!Number.isInteger(count) || count < 1 || count > MAX_WARN_COUNT) return replyError(message, "400 Bad Request", `> *Nombre d'avertissements entre 1 et ${MAX_WARN_COUNT}.*`)
      if (!action) return replyError(message, "400 Bad Request", `> *Sanction invalide : ${Object.keys(ACTION_ALIASES).map((a) => `\`${a}\``).join(", ")}.*`)
      let duration: number | null = null
      if (TIMED_ESCALATION_ACTIONS.includes(action)) {
        duration = parseTime(args[3] ?? "")
        const limits = DURATION_LIMITS[action]
        if (duration === null || duration < limits.min || duration > limits.max) return replyError(message, "400 Bad Request", "> *Durée invalide pour cette sanction (ex : `10m`, `1h`, `7d`).*")
      }
      rules = rules.filter((r) => r.count !== count)
      if (rules.length >= MAX_ESCALATION_RULES) return replyError(message, "400 Bad Request", `> *Maximum ${MAX_ESCALATION_RULES} règles.*`)
      rules.push({ count, action, duration })
      rules.sort((a, b) => a.count - b.count)
    } else if (mode === "remove") {
      const count = Number(args[1])
      if (!rules.some((r) => r.count === count)) return replyError(message, "404 Not Found", "> *Aucune règle pour ce nombre d'avertissements.*")
      rules = rules.filter((r) => r.count !== count)
    } else if (mode === "expiry") {
      const days = Number(args[1])
      if (!Number.isInteger(days) || days < 0 || days > MAX_WARN_EXPIRY_DAYS) return replyError(message, "400 Bad Request", `> *Jours entre 0 (jamais) et ${MAX_WARN_EXPIRY_DAYS}.*`)
      expiry = days
    } else if (mode === "reset") {
      rules = []
      expiry = 0
    } else if (mode) {
      return replyError(message, "400 Bad Request", "> *Mode inconnu : `add`, `remove`, `expiry` ou `reset`.*")
    }

    if (mode) {
      await ModerationConfig.findOneAndUpdate(
        { guildId: guild.id },
        { $set: { warnEscalation: rules, warnExpiryDays: expiry } },
        { upsert: true, setDefaultsOnInsert: true }
      )
    }
    await message.reply({
      embeds: [uiEmbed("settings", "Politique d'avertissements", summary(rules, expiry), { subtitle: mode ? "Configuration enregistrée" : guild.name, color: mode ? UI_ACCENT.on : UI_ACCENT.neutral })],
    })
  },
}
