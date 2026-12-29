const { EmbedBuilder } = require('discord.js');
const config = require('./config');

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  if (member.roles && member.roles.cache.has('1537784742022484108')) return true;
  return false;
}

const IGNORED_CHANNEL_IDS = [];

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX || 'x')) return;
    const args = message.content.slice((config.PREFIX || 'x').length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'claim') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh `xclaim` này!**');
      let targetUser = message.mentions.users.first();
      if (!targetUser && message.reference && message.reference.messageId) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          targetUser = repliedMsg.author;
        } catch (err) {}
      }
      if (!targetUser) return message.reply('❌ **Cú pháp:** `xclaim <@user>` hoặc **Reply** tin nhắn người cần kiểm tra!');

      const waitMsg = await message.channel.send(`🔍 Đang quét lịch sử trúng GA của <@${targetUser.id}>, chờ xíu nhé...`);
      try {
        const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
        let totalMessagesScanned = 0;
        const textChannels = Array.from(message.guild.channels.cache.filter(c =>
          c.isTextBased() && !IGNORED_CHANNEL_IDS.includes(c.id) &&
          c.permissionsFor(message.guild.members.me)?.has('ViewChannel') &&
          c.permissionsFor(message.guild.members.me)?.has('ReadMessageHistory')
        ).values());

        const channelPromises = textChannels.map(async (channel) => {
          const channelWins = [];
          let lastId = null;
          let channelFetched = 0;
          while (channelFetched < 150) {
            const fetchOptions = { limit: 100 };
            if (lastId) fetchOptions.before = lastId;
            let messages;
            try { messages = await channel.messages.fetch(fetchOptions); } catch (err) { break; }
            if (!messages || messages.size === 0) break;
            let reachedTimeLimit = false;
            for (const msg of messages.values()) {
              totalMessagesScanned++;
              if (msg.createdTimestamp < oneDayAgo) { reachedTimeLimit = true; break; }
              const content = `${msg.content || ''} ${msg.embeds?.[0]?.description || ''} ${msg.embeds?.[0]?.title || ''}`;
              if (content.includes(targetUser.id) && (content.includes('thắng lớn') || content.includes('Rượu vang được nâng lên') || content.toLowerCase().includes('chúc mừng'))) {
                channelWins.push({ channelName: channel.name, botName: msg.author ? msg.author.username : 'Unknown Bot', prize: 'Phần thưởng Giveaway', jumpUrl: msg.url, time: `<t:${Math.floor(msg.createdTimestamp / 1000)}:R>` });
              }
            }
            lastId = messages.last().id;
            channelFetched += messages.size;
            if (reachedTimeLimit) break;
          }
          return channelWins;
        });

        const winDetails = (await Promise.all(channelPromises)).flat();
        const embed = new EmbedBuilder()
          .setTitle(`🎁 Thống Kê Claim Giveaway (24 Giờ Qua)`)
          .setDescription(`• **Thành viên:** <@${targetUser.id}>\n• **Đã quét:** \`${totalMessagesScanned} tin nhắn\`\n• **Tổng số giải trúng:** \`${winDetails.length} giải\`\n\n` + (winDetails.length > 0 ? winDetails.map((w, i) => `**${i + 1}.** Quà: **${w.prize}** — Kênh: \`#${w.channelName}\` — Từ bot **${w.botName}** (${w.time}) — [Xem tin gốc](${w.jumpUrl})`).join('\n') : `*Không tìm thấy lịch sử trúng GA nào trong 24h qua.*`))
          .setColor(0xC7A9C9)
          .setFooter({ text: `Yêu cầu bởi ${message.member.displayName}` });
        await waitMsg.edit({ content: null, embeds: [embed] });
      } catch (err) {
        console.error("Lỗi claim:", err);
        await waitMsg.edit('❌ Đã xảy ra lỗi khi quét dữ liệu!');
      }
    }
  });
};
