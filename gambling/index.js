const { DAILY_XU, DAILY_COOLDOWN_MS, initGamblingDB, getUser, getXu, addXu } = require('./database');
const { isGuildAllowed } = require('./allowedServers');
const { handleBank } = require('./bank');
const { handleBkb } = require('./bkb');
const { handleMine } = require('./mine');
const { handleQuay } = require('./quay');

const cooldowns = new Map();

async function handleGamblingCommand(message, command, args) {
  const validCmds = ['xcash', 'xdaily', 'xbank', 'xbkb', 'xmine', 'xquay'];
  if (!validCmds.includes(command)) return false;
  if (!isGuildAllowed(message.guild?.id)) return false;

  const now = Date.now();
  const lastUsed = cooldowns.get(message.author.id) || 0;
  if (now - lastUsed < 3000 && command !== 'xcash') {
    await message.reply('⏳ Chờ vài giây trước khi chơi tiếp nhé!');
    return true;
  }
  cooldowns.set(message.author.id, now);

  if (command === 'xbank') { await handleBank(message, args); return true; }
  if (command === 'xcash') {
    const target = message.mentions.users.first() || message.author;
    await message.reply(`💰 **${target.username}** đang có **${getXu(target.id).toLocaleString()}** xu.`);
    return true;
  }
  if (command === 'xdaily') {
    const user = getUser(message.author.id);
    const diff = now - user.lastDaily;
    if (diff < DAILY_COOLDOWN_MS) {
      const rem = Math.ceil((DAILY_COOLDOWN_MS - diff) / 60000);
      await message.reply(`⏳ Bạn đã nhận hôm nay rồi! Quay lại sau **${Math.floor(rem / 60)} giờ ${rem % 60} phút**.`);
      return true;
    }
    user.lastDaily = now;
    const newBal = addXu(message.author.id, DAILY_XU);
    await message.reply(`🎁 Điểm danh thành công! Nhận **+${DAILY_XU.toLocaleString()}** xu. Số dư: **${newBal.toLocaleString()}** xu.`);
    return true;
  }
  if (command === 'xbkb') { await handleBkb(message, args); return true; }
  if (command === 'xmine') { await handleMine(message, args); return true; }
  if (command === 'xquay') { await handleQuay(message, args); return true; }
  return false;
}

module.exports = { initGamblingDB, handleGamblingCommand, getXu, addXu };
