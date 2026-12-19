import type { Client, Guild } from "discord.js"
import { applyPunishment, CARD_ACTION_LABELS } from "./apply.js"
import { logModEvent, type CaseTarget } from "./cases.js"
import { ModerationConfig, Warning, getModerationConfig, type WarnEscalationRule } from "./schema.js"
import formatTime from "../formatTime.js"
import { UI_ACCENT, uiCode, uiEmbed, uiField, uiLines } from "../ui.js"

export const ESCALATION_ACTIONS: ReadonlyArray<WarnEscalationRule["action"]> = ["TIMEOUT", "MUTE", "TEMPMUTE", "KICK", "TEMPBAN", "BAN"]
export const TIMED_ESCALATION_ACTIONS: ReadonlyArray<WarnEscalationRule["action"]> = ["TIMEOUT", "TEMPMUTE", "TEMPBAN"]
export const MAX_ESCALATION_RULES = 10
export const MAX_WARN_EXPIRY_DAYS = 365

const DAY_MS = 86_400_000
const SWEEP_INTERVAL_MS = 30 * 60_000

export function describeRule(rule: WarnEscalationRule): string {
  return `${uiCode(`${rule.count} avert.`)} → ${CARD_ACTION_LABELS[rule.action]}${rule.duration ? ` ${uiCode(formatTime(rule.duration))}` : ""}`
}

/** Avertissements actifs (non révoqués) d'un membre. */
export async function activeWarningCount(guildId: string, userId: string): Promise<number> {
  return Warning.countDocuments({ guildId, userId, revoked: false })
}

/**
 * Applique la règle d'escalade correspondant exactement au nombre d'avertissements actifs.
 * La sanction est appliquée au nom du bot (hiérarchie et permissions du bot vérifiées).
 */
export async function applyWarnEscalation(client: Client, guild: Guild, target: CaseTarget): Promise<WarnEscalationRule | null> {
  if (!client.user) return null
  const config = await getModerationConfig(guild.id)
  if (!config.warnEscalation.length) return null
  const count = await activeWarningCount(guild.id, target.id)
  const rule = config.warnEscalation.find((r) => r.count === count)
  if (!rule) return null

  const reason = `Escalade automatique : ${count} avertissements actifs`
  const result = await applyPunishment(client, guild, target, { id: client.user.id, username: "Escalade automatique" }, rule.action, reason, rule.duration)
  const body = uiLines("", uiField(null, "Membre", `<@${target.id}>`), uiField(null, "Règle", describeRule(rule)), result.ok ? null : uiField(null, "Échec", result.error))
  await logModEvent(client, guild.id, uiEmbed(result.ok ? "power" : "cancel", "Escalade des avertissements", body, { color: result.ok ? UI_ACCENT.warning : UI_ACCENT.danger, timestamp: true }))
  return result.ok ? rule : null
}

/** Révoque les avertissements plus anciens que la durée configurée par serveur. */
export async function sweepExpiredWarnings(client: Client): Promise<void> {
  const configs = await ModerationConfig.find({ warnExpiryDays: { $gt: 0 } }).lean()
  const now = Date.now()
  for (const config of configs) {
    if (!client.guilds.cache.has(config.guildId)) continue
    const cutoff = now - config.warnExpiryDays * DAY_MS
    await Warning.updateMany(
      { guildId: config.guildId, revoked: false, timestamp: { $lt: cutoff } },
      { $set: { revoked: true, revokedAt: now, revokedBy: client.user?.id ?? null, revokeReason: `Expiration automatique (${config.warnExpiryDays} j)` } }
    )
  }
}

export function startWarnExpirySweep(client: Client): void {
  const run = () => void sweepExpiredWarnings(client).catch((error) => console.error("Warn expiry sweep failed:", error instanceof Error ? error.message : String(error)))
  run()
  setInterval(run, SWEEP_INTERVAL_MS).unref()
}
