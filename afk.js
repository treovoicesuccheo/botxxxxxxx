const fs = require('fs');
const path = require('path');
const config = require('./config');
const { syncToGitHub, pullFromGitHub } = require('./utils/githubSync');

const dbPath = path.join(__dirname, 'afk.json');
const RANDOM_AFK_REASONS = ['Đang bận giải cứu thế giới', 'Đang đi pha mì', 'Đang lọ mọ, đợi xíu', 'Đang ngủ bù'];

function formatAfkSentence(userId, rawText) {
  let cleanText = rawText.trim();
  if (cleanText.toLowerCase().startsWith('đang ')) cleanText = cleanText.slice(5).trim();
  if (cleanText.length > 0 && cleanText[0] === cleanText[0].toUpperCase() && cleanText.slice(0, 2) !== cleanText.slice(0, 2).toUpperCase()) {
    cleanText = cleanText[0].toLowerCase() + cleanText.slice(1);
  }
  if (!/[.!?~]$/.test(cleanText)) cleanText += '.';
  return `<@${userId}> đang ${cleanText}`;
}

module.exports = (client) => {
  let dbData = {};
  if (fs.existsSync(dbPath)) {
    try { dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch (e) { dbData = {}; }
  } else {
    fs.writeFileSync(dbPath, JSON.stringify({}, null, 2), 'utf8');
  }
  pullFromGitHub('afk.json', dbPath).then((data) => { if (data && typeof data === 'object') dbData = data; });
  function saveDB() {
    fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
    syncToGitHub(dbData, 'afk.json');
  }

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;
    const guildId = message.guild.id;
    const userId = message.author.id;
    const prefix = (config.PREFIX || 'x').toLowerCase();
    const contentLower = message.content.trim().toLowerCase();
    if (!dbData[guildId] || typeof dbData[guildId] !== 'object') dbData[guildId] = {};
    const serverAfk = dbData[guildId];
    const isAfkCommand = contentLower === `${prefix}afk` || contentLower.startsWith(`${prefix}afk `);

    if (!isAfkCommand && serverAfk[userId]) {
      const afkInfo = serverAfk[userId];
      delete serverAfk[userId];
      saveDB();
      const backTime = afkInfo.timestamp ? ` *(AFK từ <t:${afkInfo.timestamp}:R>)*` : '';
      message.reply({ content: `Chào mừng <@${userId}> đã quay trở lại!${backTime}`, allowedMentions: { users: [], repliedUser: false } })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 8000)).catch(() => {});
    }

    if (isAfkCommand) {
      const reason = message.content.slice(prefix.length + 3).trim();
      serverAfk[userId] = { reason: reason || null, timestamp: Math.floor(Date.now() / 1000) };
      saveDB();
      const replyText = reason ? formatAfkSentence(userId, reason) : `<@${userId}> **đã biến mất**.`;
      return message.reply({ content: replyText, allowedMentions: { users: [], repliedUser: false } }).catch(() => {});
    }

    if (message.mentions.users.size > 0) {
      const notifiedUsers = new Set();
      for (const [mentionedId, mentionedUser] of message.mentions.users) {
        if (mentionedUser.bot || mentionedId === userId) continue;
        if (serverAfk[mentionedId] && !notifiedUsers.has(mentionedId)) {
          notifiedUsers.add(mentionedId);
          const afkInfo = serverAfk[mentionedId];
          const rawReason = afkInfo.reason && afkInfo.reason.length > 0 ? afkInfo.reason : RANDOM_AFK_REASONS[Math.floor(Math.random() * RANDOM_AFK_REASONS.length)];
          await message.reply({ content: formatAfkSentence(mentionedId, rawReason), allowedMentions: { users: [], repliedUser: false } }).catch(() => {});
        }
      }
    }
  });
};
