import type { Client, PermissionsString } from "discord.js"
import type { Command } from "../types.js"

/** Libellés FR des permissions les plus demandées par les commandes du bot. */
const PERMISSION_LABELS: Partial<Record<PermissionsString, string>> = {
  Administrator: "Administrateur",
  ManageGuild: "Gérer le serveur",
  ManageRoles: "Gérer les rôles",
  ManageChannels: "Gérer les salons",
  ManageMessages: "Gérer les messages",
  ManageNicknames: "Gérer les pseudos",
  KickMembers: "Expulser des membres",
  BanMembers: "Bannir des membres",
  ModerateMembers: "Exclure temporairement",
  MoveMembers: "Déplacer des membres",
  MuteMembers: "Rendre muet",
  ManageEmojisAndStickers: "Gérer les emojis",
  ManageGuildExpressions: "Gérer les expressions",
}

export function formatMissingPermissions(missing: PermissionsString[]): string {
  return missing.map((perm) => `\`${PERMISSION_LABELS[perm] ?? perm}\``).join(", ")
}

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

const MIN_SUGGEST_LENGTH = 3
const MAX_SUGGEST_DISTANCE = 2

/** Commande la plus proche (nom ou alias) d'une saisie inconnue, ou null si rien d'assez proche. */
export function suggestCommand(client: Client, input: string): Command | null {
  if (input.length < MIN_SUGGEST_LENGTH) return null
  let best: { command: Command; distance: number } | null = null
  for (const command of client.commands.values()) {
    if (command.access) continue
    for (const name of [command.name, ...command.aliases]) {
      const distance = levenshtein(input, name.toLowerCase())
      if (distance <= MAX_SUGGEST_DISTANCE && (!best || distance < best.distance)) best = { command, distance }
    }
  }
  return best?.command ?? null
}

const COMMAND_COOLDOWN_MS = 2_000
const lastUse = new Map<string, number>()

/** Anti-spam léger : vrai si l'utilisateur a lancé une commande il y a moins de 2 s. */
export function isOnCooldown(userId: string): boolean {
  const now = Date.now()
  const previous = lastUse.get(userId) ?? 0
  if (now - previous < COMMAND_COOLDOWN_MS) return true
  lastUse.set(userId, now)
  if (lastUse.size > 5_000) {
    for (const [id, ts] of lastUse) if (now - ts > COMMAND_COOLDOWN_MS) lastUse.delete(id)
  }
  return false
}

/** `MAINTENANCE=true` : les commandes répondent un message de maintenance (sauf développeurs). */
export function isMaintenance(): boolean {
  return /^(1|true|yes)$/i.test(process.env.MAINTENANCE ?? "")
}

export function maintenanceMessage(): string {
  return process.env.MAINTENANCE_MESSAGE?.trim().slice(0, 500) || "Le bot est en maintenance, réessayez dans quelques minutes."
}
