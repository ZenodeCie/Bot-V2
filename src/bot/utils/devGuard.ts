import type { Client, Guild, User } from "discord.js"
import config from "../config.js"
import type { Command } from "../types.js"

/**
 * Accès restreints des commandes sensibles :
 * - `owner` : propriétaires du bot (client du Core inclus) — ex. configuration premium ;
 * - `developer` : développeurs de la plateforme uniquement — ex. `eval` (accès à la machine).
 */
export type CommandAccess = "owner" | "developer"

export function isDeveloper(userId: string): boolean {
  return config.developerIds.includes(userId)
}

export function isBotOwner(userId: string): boolean {
  return isDeveloper(userId) || config.ownerId.includes(userId)
}

export function hasCommandAccess(command: Pick<Command, "access">, userId: string): boolean {
  if (command.access === "developer") return isDeveloper(userId)
  if (command.access === "owner") return isBotOwner(userId)
  return true
}

/** Trace chaque usage (autorisé ou non) d'une commande restreinte, sans jamais journaliser son contenu. */
export function logRestrictedUse(command: Pick<Command, "name" | "access">, user: User, guild: Guild | null, allowed: boolean): void {
  const where = guild ? `${guild.name} (${guild.id})` : "DM"
  const line = `[Security] ${allowed ? "Allowed" : "DENIED"} ${command.access} command "${command.name}" by ${user.tag} (${user.id}) in ${where}`
  if (allowed) console.warn(line)
  else console.error(line)
}

const SECRET_ENV_KEY = /(TOKEN|SECRET|PASS|KEY|URI|DSN|WEBHOOK)/i
const MIN_SECRET_LENGTH = 8
/** Forme des tokens de bot Discord (id base64 . horodatage . HMAC). */
const DISCORD_TOKEN = /[\w-]{23,28}\.[\w-]{6,7}\.[\w-]{27,40}/g

/** Masque le token du bot, les variables d'environnement sensibles et tout ce qui ressemble à un token Discord. */
export function redactSecrets(text: string, client?: Client): string {
  const secrets = new Set<string>()
  if (client?.token) secrets.add(client.token)
  if (config.token) secrets.add(config.token)
  if (config.mongodbUri) secrets.add(config.mongodbUri)
  for (const [key, value] of Object.entries(process.env)) {
    if (value && value.length >= MIN_SECRET_LENGTH && SECRET_ENV_KEY.test(key)) secrets.add(value)
  }
  let output = text
  for (const secret of [...secrets].sort((a, b) => b.length - a.length)) output = output.split(secret).join("[REDACTED]")
  return output.replace(DISCORD_TOKEN, "[REDACTED_TOKEN]")
}
