import type { ChatInputCommandInteraction, Client, Interaction } from "discord.js"
import { MessageFlags } from "discord.js"
import buildErrorEmbed from "../utils/errorEmbed.js"
import { guardConfigHubInteraction } from "../utils/configHub/access.js"
import { USER_CONTEXT_COMMANDS, argsFromSlash, asCommandMessage, resolveSlashCommand } from "../utils/slash.js"
import { getBlockingEntry } from "../utils/blacklist/engine.js"
import { formatMissingPermissions, isMaintenance, maintenanceMessage } from "../utils/commandUx.js"
import { hasCommandAccess, isDeveloper, logRestrictedUse } from "../utils/devGuard.js"
import { UI_ACCENT, uiEmbed, uiLines, uiQuote } from "../utils/ui.js"

export default {
  name: "interactionCreate",
  async execute(client: Client, interaction: Interaction) {
    if (interaction.isChatInputCommand()) {
      const command = resolveSlashCommand(client, interaction)
      if (!command) return

      if (command.access) {
        const allowed = hasCommandAccess(command, interaction.user.id)
        logRestrictedUse(command, interaction.user, interaction.guild, allowed)
        if (!allowed) {
          return interaction.reply({
            embeds: [buildErrorEmbed("403 Forbidden", "> *Cette commande est réservée à l'équipe du bot.*")],
            flags: MessageFlags.Ephemeral,
          })
        }
      }

      if (isMaintenance() && !isDeveloper(interaction.user.id)) {
        return interaction.reply({
          embeds: [uiEmbed("loop", "Maintenance", uiLines("", uiQuote(maintenanceMessage())), { color: UI_ACCENT.warning })],
          flags: MessageFlags.Ephemeral,
        })
      }

      if (interaction.guildId) {
        const blacklistEntry = await getBlockingEntry(interaction.guildId, interaction.user.id).catch(() => null)
        if (blacklistEntry) {
          return interaction.reply({
            embeds: [
              buildErrorEmbed(
                "403 Forbidden",
                `> *Vous êtes en blacklist sur ce serveur, vous ne pouvez pas utiliser ce bot.*\n> ***Raison :** ${blacklistEntry.reason}*`
              ),
            ],
            flags: MessageFlags.Ephemeral,
          })
        }
      }

      if (command.permissions?.length) {
        const missing = interaction.memberPermissions?.missing(command.permissions)
        if (missing?.length) {
          return interaction.reply({
            embeds: [buildErrorEmbed("401 Unauthorized", `> *Permission manquante : ${formatMissingPermissions(missing)}.*`)],
            flags: MessageFlags.Ephemeral,
          })
        }
      }

      const args = command.slashArgs?.(interaction) ?? argsFromSlash(interaction, command.slash)
      const message = asCommandMessage(interaction, command.name, args)
      try {
        await command.execute(client, message, args)
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: "> *Cette commande est réservée.*", flags: MessageFlags.Ephemeral }).catch(() => undefined)
        }
      } catch (error) {
        console.error(`Erreur lors de l'exécution de /${command.name}:`, error)
        const payload = {
          embeds: [buildErrorEmbed("500 Internal Server Error", "> *Une erreur est survenue pendant l'exécution de la commande.*\n```\n" + error + "\n```")],
        }
        const send = interaction.replied || interaction.deferred ? interaction.followUp.bind(interaction) : interaction.reply.bind(interaction)
        await send({ ...payload, flags: MessageFlags.Ephemeral }).catch(() => undefined)
      }
      return
    }

    if (interaction.isUserContextMenuCommand()) {
      const mapping = USER_CONTEXT_COMMANDS.find((entry) => entry.name === interaction.commandName)
      const command = mapping ? client.commands.get(mapping.command) : undefined
      if (!command) return
      const missing = command.permissions.length ? interaction.memberPermissions?.missing(command.permissions) : []
      if (missing?.length) {
        await interaction.reply({
          embeds: [buildErrorEmbed("401 Unauthorized", `> *Permission manquante : ${formatMissingPermissions(missing)}.*`)],
          flags: MessageFlags.Ephemeral,
        })
        return
      }
      const args = [interaction.targetId]
      const message = asCommandMessage(interaction as unknown as ChatInputCommandInteraction, command.name, args)
      try {
        await command.execute(client, message, args)
      } catch (error) {
        console.error(`Erreur lors du menu contextuel ${interaction.commandName}:`, error)
        if (!interaction.replied && !interaction.deferred) {
          await interaction
            .reply({ embeds: [buildErrorEmbed("500 Internal Server Error", "> *Une erreur est survenue.*")], flags: MessageFlags.Ephemeral })
            .catch(() => undefined)
        }
      }
      return
    }

    if (await guardConfigHubInteraction(interaction)) return

    for (const handler of client.interactions.values()) {
      try {
        if (await handler(client, interaction)) return
      } catch (error) {
        console.error(`Erreur lors du traitement d'une interaction:`, error)
      }
    }
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      try {
        if (interaction.isMessageComponent()) {
          await interaction.deferUpdate()
        } else {
          await interaction.deferReply({ flags: MessageFlags.Ephemeral })
        }
      } catch {
        /* fallback best-effort */
      }
    }
  },
}
