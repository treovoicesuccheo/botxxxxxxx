const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');
const config = require('./config');
const { syncToGitHub, pullFromGitHub } = require('./utils/githubSync');

const dbPath = path.join(__dirname, 'responses.json');

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

module.exports = (client) => {
  let dbData = {};
  if (fs.existsSync(dbPath)) {
    try { dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch (e) {}
  } else {
    fs.writeFileSync(dbPath, JSON.stringify({}, null, 2), 'utf8');
  }
  pullFromGitHub('responses.json', dbPath).then(data => { if (data && typeof data === 'object') dbData = data; });
  function saveDB() {
    fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
    syncToGitHub(dbData, 'responses.json');
  }

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;
    const guildId = message.guild.id;
    if (!dbData[guildId] || typeof dbData[guildId] !== 'object') dbData[guildId] = {};
    const serverResponses = dbData[guildId];
    const lowerContent = message.content.toLowerCase().trim();

    if (!lowerContent.startsWith(config.PREFIX) && serverResponses[lowerContent]) {
      const responseData = serverResponses[lowerContent];
      if (typeof responseData === 'string') return message.channel.send(responseData).catch(() => {});
      else if (typeof responseData === 'object') {
        const sendOptions = {};
        if (responseData.text) sendOptions.content = responseData.text;
        if (responseData.image) sendOptions.files = [responseData.image];
        return message.channel.send(sendOptions).catch(() => {});
      }
    }

    if (!message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'res') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      const fullArgs = message.content.slice(config.PREFIX.length + 3).trim();
      const parts = fullArgs.split(' _ ');
      const keyword = parts[0]?.trim().toLowerCase();
      const responseText = parts[1]?.trim();
      const attachment = message.attachments.first();
      if (!keyword || (!responseText && !attachment)) {
        return message.reply('❌ **Cú pháp hợp lệ:** `xres <từ_khóa> _ <câu_trả_lời>`\n*(Lưu ý phải có khoảng trắng ở hai bên dấu gạch dưới ` _ `)*');
      }
      serverResponses[keyword] = { text: responseText || "", image: attachment ? attachment.url : null };
      saveDB();
      const embed = new EmbedBuilder().setTitle('📌 Đã thêm Auto Response').setDescription(`• **Từ khóa:** \`${keyword}\`\n• **Trả lời:** ${responseText || "*(Chỉ có ảnh)*"}`).setColor(0x2ECC71);
      if (attachment) embed.setImage(attachment.url);
      return message.channel.send({ embeds: [embed] });
    }

    if (command === 'delres') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      const keyword = args.join(' ').toLowerCase();
      if (!keyword) return message.reply('❌ **Cú pháp hợp lệ:** `xdelres <từ_khóa>`');
      if (!serverResponses[keyword]) return message.reply(`❌ Không tìm thấy từ khóa tự động nào là \`${keyword}\`!`);
      delete serverResponses[keyword];
      saveDB();
      return message.reply(`✅ Đã xóa phản hồi tự động cho từ khóa: **\`${keyword}\`**!`);
    }

    if (command === 'listres') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền sử dụng lệnh này!**');
      const keywords = Object.keys(serverResponses);
      if (keywords.length === 0) return message.reply('📭 Server này chưa có câu trả lời tự động nào.');
      const listEmbed = new EmbedBuilder().setTitle('📜 Danh sách Auto Response').setColor(0xC7A9C9).setTimestamp();
      let description = '';
      keywords.forEach((kw, index) => {
        const res = serverResponses[kw];
        let resType = "Văn bản";
        if (typeof res === 'object') {
          if (res.text && res.image) resType = "Văn bản + Ảnh";
          else if (res.image) resType = "Chỉ có Ảnh";
        }
        description += `**${index + 1}.** \`${kw}\` ➔ [${resType}]\n`;
      });
      listEmbed.setDescription(description);
      return message.reply({ embeds: [listEmbed] });
    }
  });
};
