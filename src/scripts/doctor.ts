import { execFile } from "node:child_process"
import { accessSync, constants, existsSync, readdirSync, statSync } from "node:fs"
import { resolve } from "node:path"
import { promisify } from "node:util"
import { config as loadDotenv } from "dotenv"
import mongoose from "mongoose"

/**
 * Diagnostic de la VM (`npm run doctor`) : vérifie l'environnement sans jamais afficher de secret.
 * Code de sortie 1 si une vérification bloquante échoue.
 */

const MIN_NODE_MAJOR = 18
const MONGO_TIMEOUT_MS = 5_000
const run = promisify(execFile)

type Level = "ok" | "warn" | "fail"
const results: Array<{ level: Level; label: string; detail: string }> = []
const report = (level: Level, label: string, detail = "") => results.push({ level, label, detail })

function env(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim()
    if (value) return value
  }
  return undefined
}

function checkNode(): void {
  const major = Number(process.versions.node.split(".")[0])
  report(major >= MIN_NODE_MAJOR ? "ok" : "fail", "Node.js", `v${process.versions.node} (≥ ${MIN_NODE_MAJOR} requis)`)
}

function checkEnv(repoRoot: string): void {
  report(existsSync(resolve(repoRoot, ".env")) ? "ok" : "fail", "Fichier .env", existsSync(resolve(repoRoot, ".env")) ? "présent" : "absent")
  const required: Array<[string, string[]]> = [
    ["CORE_API_URL", []],
    ["API_KEY", ["API_KEY_VM_BOTS_FREE", "API_KEY_VM_BOTS_PREMIUM"]],
    ["VM_HOST", []],
  ]
  for (const [name, aliases] of required) report(env(name, ...aliases) ? "ok" : "fail", name, env(name, ...aliases) ? "défini" : "manquant")
  const apiUrl = env("CORE_API_URL")
  if (apiUrl) {
    try {
      const url = new URL(apiUrl)
      report(url.protocol === "https:" ? "ok" : "warn", "CORE_API_URL (protocole)", url.protocol === "https:" ? "https" : `${url.protocol} — https recommandé`)
    } catch {
      report("fail", "CORE_API_URL (format)", "URL invalide")
    }
  }
  report(/^(1|true|yes)$/i.test(process.env.DISABLE_EVAL ?? "") ? "ok" : "warn", "DISABLE_EVAL", process.env.DISABLE_EVAL ? "défini" : "non défini — eval actif pour les développeurs")
}

function checkDirectory(label: string, dir: string, secretFiles: boolean): void {
  if (!existsSync(dir)) {
    report("warn", label, `${dir} inexistant (créé au besoin)`)
    return
  }
  try {
    accessSync(dir, constants.W_OK)
  } catch {
    report("fail", label, `${dir} non accessible en écriture`)
    return
  }
  if (!secretFiles || process.platform === "win32") {
    report("ok", label, dir)
    return
  }
  const exposed = readdirSync(dir).filter((file) => file.endsWith(".json") && (statSync(resolve(dir, file)).mode & 0o077) !== 0)
  report(exposed.length ? "fail" : "ok", label, exposed.length ? `${exposed.length} config(s) lisible(s) par d'autres (chmod 600 attendu)` : `${dir} (permissions 600)`)
}

async function checkPm2(): Promise<void> {
  try {
    const { stdout } = await run("pm2", ["-v"], { timeout: 10_000, shell: process.platform === "win32" })
    report("ok", "PM2", `v${stdout.trim()}`)
  } catch {
    report("fail", "PM2", "introuvable (npm i -g pm2)")
  }
}

async function checkMongo(): Promise<void> {
  const uri = env("MONGODB_URI")
  if (!uri) {
    report("warn", "MongoDB", "MONGODB_URI non défini — stockage fichiers")
    return
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: MONGO_TIMEOUT_MS })
    report("ok", "MongoDB", "connexion réussie")
  } catch (error) {
    const reason = error instanceof Error ? error.name : "erreur"
    report("fail", "MongoDB", `connexion impossible (${reason})`)
  } finally {
    await mongoose.disconnect().catch(() => undefined)
  }
}

async function main(): Promise<void> {
  const repoRoot = process.env.REPO_ROOT ?? process.cwd()
  loadDotenv({ path: resolve(repoRoot, ".env"), quiet: true })
  checkNode()
  checkEnv(repoRoot)
  checkDirectory("Dossier configs", resolve(repoRoot, env("CONFIGS_DIR", "CONFIGS_PATH") ?? "./configs"), true)
  checkDirectory("Dossier data", resolve(repoRoot, env("DATA_DIR") ?? "./data"), false)
  await checkPm2()
  await checkMongo()

  const icons: Record<Level, string> = { ok: "✔", warn: "⚠", fail: "✖" }
  console.log("\nZenodeBots — diagnostic de la VM\n")
  for (const { level, label, detail } of results) console.log(`  ${icons[level]} ${label.padEnd(26)} ${detail}`)
  const failures = results.filter((r) => r.level === "fail").length
  const warnings = results.filter((r) => r.level === "warn").length
  console.log(`\n  ${failures} échec(s), ${warnings} avertissement(s)\n`)
  process.exit(failures ? 1 : 0)
}

void main()
