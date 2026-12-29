const { EmbedBuilder } = require('discord.js');
const config = require('./config');

const serverStats = new Map();
function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}
function getVietnamDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

module.exports = (client) => {
  client.serverStats = serverStats;
  client.on('guildMemberAdd', (member) => {
    const guildId = member.guild.id;
    if (!serverStats.has(guildId)) serverStats.set(guildId, new Map());
    const gStats = serverStats.get(guildId);
    const today = getVietnamDate(0);
    if (!gStats.has(today)) gStats.set(today, { joined: 0, left: 0, total: member.guild.memberCount });
    gStats.get(today).joined++;
    gStats.get(today).total = member.guild.memberCount;
  });
  client.on('guildMemberRemove', (member) => {
    const guildId = member.guild.id;
    if (!serverStats.has(guildId)) serverStats.set(guildId, new Map());
    const gStats = serverStats.get(guildId);
    const today = getVietnamDate(0);
    if (!gStats.has(today)) gStats.set(today, { joined: 0, left: 0, total: member.guild.memberCount });
    gStats.get(today).left++;
    gStats.get(today).total = member.guild.memberCount;
  });
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();
    if (command === 'stats' || command === 'thongke') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền xem thống kê!**');
      const days = parseInt(args[0]) || 1;
      if (![1, 3, 7, 30].includes(days)) return message.reply('❌ **Cú pháp hợp lệ:** `xstats`, `xstats 3`, `xstats 7` hoặc `xstats 30`');
      const gStats = serverStats.get(message.guild.id) || new Map();
      let totalJoined = 0, totalLeft = 0;
      for (let i = 0; i < days; i++) {
        const dayData = gStats.get(getVietnamDate(i));
        if (dayData) { totalJoined += dayData.joined; totalLeft += dayData.left; }
      }
      const statsEmbed = new EmbedBuilder()
        .setTitle(`📊 Thống Kê Biến Động Thành Viên (${days === 1 ? 'Hôm Nay' : `${days} Ngày Qua`})`)
        .setDescription(`• **Tổng số thành viên hiện tại:** \`${message.guild.memberCount} mem\`\n• **Số mem gia nhập :** \`+${totalJoined} mem\`\n• **Số mem rời đi :** \`-${totalLeft} mem\`\n• **Biến động thực tế:** \`${totalJoined - totalLeft >= 0 ? '+' : ''}${totalJoined - totalLeft} mem\``)
        .setColor(0xC7A9C9).setFooter({ text: `Cập nhật theo mốc giờ Việt Nam (GMT+7)` });
      return message.channel.send({ embeds: [statsEmbed] });
    }
  });
};
