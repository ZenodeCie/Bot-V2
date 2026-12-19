import type { Client, Message } from "discord.js"
import config from "../config.js"
import buildErrorEmbed from "../utils/errorEmbed.js"
import { Guild } from "../utils/initData.js"
import { getBlockingEntry } from "../utils/blacklist/engine.js"
import { formatMissingPermissions, isMaintenance, isOnCooldown, maintenanceMessage, suggestCommand } from "../utils/commandUx.js"
import { hasCommandAccess, isDeveloper, logRestrictedUse } from "../utils/devGuard.js"
import { UI_ACCENT, uiCode, uiEmbed, uiField, uiHint, uiLines, uiQuote } from "../utils/ui.js"

export default {
  name: "messageCreate",
  async execute(client: Client, message: Message) {
    if (message.author.bot) return

    let prefix = config.prefix
    if (message.guild) {
      try {
        prefix =
          (await Guild.findOne({ guildId: message.guild.id }).select("prefix").lean())?.prefix ?? config.prefix
      } catch {
        prefix = config.prefix
      }
    }

    if (client.user && new RegExp(`^<@!?${client.user.id}>\\s*$`).test(message.content)) {
      return message.reply({
        embeds: [
          uiEmbed(
            "pin",
            client.user.username,
            uiLines(
              "",
              uiField(null, "Préfixe", uiCode(prefix)),
              uiField(null, "Aide", `${uiCode(`${prefix}help`)} ou ${uiCode("/help")}`),
              uiField(null, "Configuration", uiCode("/config"))
            ),
            { subtitle: "Besoin d'aide ? Voici comment commencer", color: config.colors.prime }
          ),
        ],
        allowedMentions: { repliedUser: false },
      })
    }

    if (!message.content.startsWith(prefix)) return

    const args = message.content.slice(prefix.length).trim().split(/ +/)
    const commandName = args.shift()?.toLowerCase()
    if (!commandName) return

    const command =
      client.commands.get(commandName) ??
      client.commands.find((cmd) => cmd.aliases?.includes(commandName))
    if (!command) {
      const suggestion = suggestCommand(client, commandName)
      if (suggestion) {
        await message
          .reply({
            embeds: [
              uiEmbed("pin", "Commande inconnue", uiLines("", `> Vouliez-vous dire ${uiCode(`${prefix}${suggestion.name}`)} ?`, uiHint(suggestion.description))),
            ],
            allowedMentions: { repliedUser: false },
          })
          .catch(() => undefined)
      }
      return
    }

    if (command.access) {
      const allowed = hasCommandAccess(command, message.author.id)
      logRestrictedUse(command, message.author, message.guild, allowed)
      if (!allowed) return
    }

    if (isOnCooldown(message.author.id)) return

    if (isMaintenance() && !isDeveloper(message.author.id)) {
      return message.reply({ embeds: [uiEmbed("loop", "Maintenance", uiLines("", uiQuote(maintenanceMessage())), { color: UI_ACCENT.warning })] })
    }

    if (message.guild) {
      const blacklistEntry = await getBlockingEntry(message.guild.id, message.author.id).catch(() => null)
      if (blacklistEntry) {
        return message.reply({
          embeds: [
            buildErrorEmbed(
              "403 Forbidden",
              `> *Vous êtes en blacklist sur ce serveur, vous ne pouvez pas utiliser ce bot.*\n> ***Raison :** ${blacklistEntry.reason}*`
            ),
          ],
        })
      }
    }

    if (command.permissions?.length) {
      const missing = message.member?.permissions.missing(command.permissions)
      if (missing?.length) {
        return message.reply({
          embeds: [buildErrorEmbed("401 Unauthorized", `> *Permission manquante : ${formatMissingPermissions(missing)}.*`)],
        })
      }
    }

    try {
      await command.execute(client, message, args)
    } catch (error) {
      console.error(`Erreur lors de l'exécution de ${commandName}:`, error)
      await message
        .reply({ embeds: [buildErrorEmbed("500 Internal Server Error", "> *Une erreur est survenue pendant l'exécution de la commande.*\n```\n" + error + "\n```")] })
        .catch(() => undefined)
    }
  },
}
