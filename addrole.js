const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');
const config = require('./config');
const { syncToGitHub, pullFromGitHub } = require('./utils/githubSync');

const dbPath = path.join(__dirname, 'roles.json');

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

function canUseAddRole(member) {
  if (!member) return false;
  if (isGAAdmin(member)) return true;
  if (member.roles && member.roles.cache.has('1537784742022484108')) return true;
  return false;
}

module.exports = (client) => {
  let dbData = {};
  if (fs.existsSync(dbPath)) {
    try { dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch (e) {}
  } else {
    fs.writeFileSync(dbPath, JSON.stringify({}, null, 2), 'utf8');
  }
  pullFromGitHub('roles.json', dbPath).then(data => { if (data && typeof data === 'object') dbData = data; });
  function saveDB() {
    fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
    syncToGitHub(dbData, 'roles.json');
  }

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();
    const guildId = message.guild.id;
    if (!dbData[guildId] || typeof dbData[guildId] !== 'object') dbData[guildId] = {};
    const serverRoles = dbData[guildId];

    if (command === 'luu') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      const roleMention = message.mentions.roles.first();
      const keyword = args[1]?.toLowerCase();
      if (!roleMention || !keyword) return message.reply('❌ **Cú pháp hợp lệ:** `xluu <@&id_role> <từ_khóa_lối_tắt>`');
      serverRoles[keyword] = roleMention.id;
      saveDB();
      const embed = new EmbedBuilder().setTitle('📌 Đã Lưu Lối Tắt Role').setDescription(`• **Role:** <@&${roleMention.id}>\n• **Từ khóa lối tắt:** \`${keyword}\``).setColor(0xC7A9C9);
      return message.channel.send({ embeds: [embed] });
    }

    if (command === 'add') {
      if (!canUseAddRole(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      let targetMember = message.mentions.members.first();
      let keywordIndex = 1;
      if (!targetMember && message.reference && message.reference.messageId) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          targetMember = await message.guild.members.fetch(repliedMsg.author.id);
          keywordIndex = 0;
        } catch (err) {}
      }
      const keyword = args[keywordIndex]?.toLowerCase();
      if (!targetMember || !keyword) return message.reply('❌ **Cú pháp hợp lệ:** `xadd <@user> <từ_khóa>` hoặc **Reply** tin nhắn kèm `xadd <từ_khóa>`');
      if (!serverRoles[keyword]) return message.reply(`❌ Không tìm thấy lối tắt nào với từ khóa \`${keyword}\`!`);
      const roleToAssign = message.guild.roles.cache.get(serverRoles[keyword]);
      if (!roleToAssign) return message.reply('❌ Role này không còn tồn tại trong server!');
      try {
        await targetMember.roles.add(roleToAssign);
        const successEmbed = new EmbedBuilder().setTitle(' Cấp Role Thành Công').setDescription(`• **Thành viên:** <@${targetMember.id}>\n• **Đã cấp Role:** <@&${serverRoles[keyword]}>`).setColor(0x2ECC71);
        return message.channel.send({ embeds: [successEmbed] });
      } catch (err) { return message.reply('❌ Lỗi: Bot không đủ quyền để cấp role này!'); }
    }

    if (command === 'xoa') {
      if (!canUseAddRole(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      let targetMember = message.mentions.members.first();
      let keywordIndex = 1;
      if (!targetMember && message.reference && message.reference.messageId) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          targetMember = await message.guild.members.fetch(repliedMsg.author.id);
          keywordIndex = 0;
        } catch (err) {}
      }
      const keyword = args[keywordIndex]?.toLowerCase();
      if (!targetMember || !keyword) return message.reply('❌ **Cú pháp hợp lệ:** `xxoa <@user> <từ_khóa>` hoặc **Reply** tin nhắn kèm `xxoa <từ_khóa>`');
      if (!serverRoles[keyword]) return message.reply(`❌ Không tìm thấy lối tắt nào với từ khóa \`${keyword}\`!`);
      const roleToRemove = message.guild.roles.cache.get(serverRoles[keyword]);
      if (!roleToRemove) return message.reply('❌ Role này không còn tồn tại trong server!');
      try {
        await targetMember.roles.remove(roleToRemove);
        const successEmbed = new EmbedBuilder().setTitle('✨ Gỡ Role Thành Công').setDescription(`• **Thành viên:** <@${targetMember.id}>\n• **Đã gỡ Role:** <@&${serverRoles[keyword]}>`).setColor(0xE74C3C);
        return message.channel.send({ embeds: [successEmbed] });
      } catch (err) { return message.reply('❌ Lỗi: Bot không đủ quyền để gỡ role này!'); }
    }

    if (command === 'listrole') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      const keywords = Object.keys(serverRoles);
      if (keywords.length === 0) return message.reply('📭 Hiện tại chưa có lối tắt Role nào được thiết lập ở server này.');
      const listEmbed = new EmbedBuilder().setTitle('📜 Danh sách Lối Tắt Role').setColor(0xC7A9C9).setTimestamp();
      let description = '';
      keywords.forEach((kw, index) => { description += `**${index + 1}.** Từ khóa: \`${kw}\` ➔ Role: <@&${serverRoles[kw]}>\n`; });
      listEmbed.setDescription(description);
      return message.reply({ embeds: [listEmbed] });
    }

    if (command === 'delrole') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      const keyword = args[0]?.toLowerCase();
      if (!keyword) return message.reply('❌ **Cú pháp hợp lệ:** `xdelrole <từ_khóa>`');
      if (!serverRoles[keyword]) return message.reply(`❌ Không tìm thấy lối tắt \`${keyword}\`!`);
      delete serverRoles[keyword];
      saveDB();
      return message.reply(`✅ Đã xóa thành công lối tắt cấp role cho từ khóa: **\`${keyword}\`**!`);
    }
  });
};
