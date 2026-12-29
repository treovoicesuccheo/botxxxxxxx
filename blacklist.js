const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');
const config = require('./config');
const { syncToGitHub, pullFromGitHub } = require('./utils/githubSync');

const dbPath = path.join(__dirname, 'blacklist.json');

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
    try {
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) dbData = parsed;
    } catch (e) {}
  } else {
    fs.writeFileSync(dbPath, JSON.stringify({}, null, 2), 'utf8');
  }
  pullFromGitHub('blacklist.json', dbPath).then(data => {
    if (data && typeof data === 'object' && !Array.isArray(data)) dbData = data;
  });
  function saveDB() {
    fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
    syncToGitHub(dbData, 'blacklist.json');
  }

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;
    const guildId = message.guild.id;
    if (!Array.isArray(dbData[guildId])) dbData[guildId] = [];
    const serverBlacklist = dbData[guildId];
    const lowerContent = message.content.toLowerCase();

    if (lowerContent.startsWith(config.PREFIX)) {
      const args = message.content.trim().split(/ +/);
      const command = args[0].slice(config.PREFIX.length).toLowerCase();
      if (command === 'cam') {
        if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
        const word = args.slice(1).join(' ').toLowerCase();
        if (!word) return message.reply('❌ **Cú pháp:** `xcam <từ_khóa>`');
        if (serverBlacklist.includes(word)) return message.reply('⚠️ Từ này đã có trong danh sách cấm của server này!');
        serverBlacklist.push(word);
        saveDB();
        return message.reply(`✅ Đã thêm \`${word}\` vào danh sách từ cấm của server này!`);
      }
      if (command === 'uncam') {
        if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
        const word = args.slice(1).join(' ').toLowerCase();
        if (!word) return message.reply('❌ **Cú pháp:** `xuncam <từ_khóa>`');
        dbData[guildId] = serverBlacklist.filter(w => w !== word);
        saveDB();
        return message.reply(`✅ Đã xóa \`${word}\` khỏi danh sách từ cấm của server này!`);
      }
      if (command === 'listcam') {
        if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
        if (serverBlacklist.length === 0) return message.reply('📭 Danh sách từ cấm của server này đang trống.');
        const embed = new EmbedBuilder().setTitle('🚫 Danh Sách Từ Cấm (Blacklist)').setDescription(serverBlacklist.map((w, i) => `**${i + 1}.** \`${w}\``).join('\n')).setColor(0xED4245);
        return message.reply({ embeds: [embed] });
      }
    }

    if (!isGAAdmin(message.member)) {
      const cleanText = message.content.replace(/[^a-zA-Z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi, '').toLowerCase();
      for (const word of serverBlacklist) {
        const cleanWord = word.replace(/[^a-zA-Z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi, '').toLowerCase();
        if (cleanWord && cleanText.includes(cleanWord)) {
          try {
            await message.delete();
            await message.member.timeout(5 * 60 * 1000, `Sử dụng từ ngữ bị cấm (Auto-Mod)`);
            const warnEmbed = new EmbedBuilder().setTitle('🚨 Xử Lý Vi Phạm Auto-Mod').setDescription(`<@${message.author.id}> đã bị **MUTE 5 PHÚT** và xóa tin nhắn do cố tình sử dụng từ khóa bị cấm!`).setColor(0xED4245);
            const warnMsg = await message.channel.send({ embeds: [warnEmbed] });
            setTimeout(() => warnMsg.delete().catch(() => {}), 15000);
          } catch (err) {
            console.error('Lỗi khi xóa hoặc mute người dùng vi phạm từ cấm:', err);
          }
          break;
        }
      }
    }
  });
};
