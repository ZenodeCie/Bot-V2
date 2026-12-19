import { EmbedBuilder, type Client } from "discord.js"
import { colors } from "../../config.js"
import { type AppEmojiName } from "../appEmojis.js"
import { uiEmbed } from "../ui.js"

export function buildPartnershipEmbed(
  name: AppEmojiName,
  title: string,
  desc: string,
  color: `#${string}` | null = colors.prime
): EmbedBuilder {
  return uiEmbed(name, title, desc, { color, timestamp: true })
}

export async function sendToChannel(client: Client, channelId: string | null, embed: EmbedBuilder, extra: Record<string, unknown> = {}): Promise<string | null> {
  try {
    if (!channelId) return null
    const channel = client.channels.cache.get(channelId)
    if (!channel) return null
    if (!channel.isTextBased() || !channel.isSendable()) return null
    const sent = await channel.send({ embeds: [embed], ...extra })
    return sent.id
  } catch (error) {
    console.error(`Failed to send partnership message to channel ${channelId}:`, error)
    return null
  }
}
