import { type Client, type Message } from "discord.js"
import { logCommandUse, requireGuild } from "../../utils/moderation/helpers.js"
import { uiCode, uiEmbed, uiHint, uiLines } from "../../utils/ui.js"

const BOOST_PINK = 0xf47fff
const MAX_LISTED = 40

export default {
  name: "boosters",
  description: "Liste les membres qui boostent le serveur.",
  category: "utils",
  aliases: ["boosts", "nitro"],
  permissions: [],
  usage: "",

  async execute(_client: Client, message: Message) {
    logCommandUse("boosters", message)
    const guild = requireGuild(message)
    if (!guild) return
    const members = await guild.members.fetch().catch(() => guild.members.cache)
    const boosters = [...members.filter((m) => m.premiumSinceTimestamp).values()].sort((a, b) => a.premiumSinceTimestamp! - b.premiumSinceTimestamp!)
    const lines = boosters.slice(0, MAX_LISTED).map((m) => `> <@${m.id}> · depuis <t:${Math.floor(m.premiumSinceTimestamp! / 1000)}:R>`)
    await message.reply({
      embeds: [
        uiEmbed("power", "Boosters", uiLines("", ...(lines.length ? lines : [uiHint("Personne ne booste le serveur pour l'instant")]), boosters.length > MAX_LISTED && uiHint(`… et ${boosters.length - MAX_LISTED} autres`)), {
          subtitle: `${uiCode(guild.premiumSubscriptionCount ?? 0)} boosts · niveau ${guild.premiumTier}`,
          color: BOOST_PINK,
        }),
      ],
      allowedMentions: { parse: [] },
    })
  },
}
