const config = require('../config');
const { getXu, addXu, parseXuInput } = require('./database');

function isBotAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some((r) => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

async function handleBank(message, args) {
  const admin = isBotAdmin(message.member);
  let target = message.mentions.users.first();
  if (!target && args[1] && /^\d{17,20}$/.test(args[1])) target = await message.client.users.fetch(args[1]).catch(() => null);
  if (!target) return message.reply('❌ Cú pháp: `xbank <@user> <số_xu>` (ví dụ: `xbank @user 50k`).');
  if (target.bot) return message.reply('❌ Không thể chuyển xu cho bot!');
  const rawAmount = args[2];
  if (!rawAmount) return message.reply('❌ Vui lòng nhập số xu muốn chuyển (ví dụ: `xbank @user 50k`).');

  if (admin) {
    const amount = parseXuInput(rawAmount, true);
    if (amount === null || amount === 0) return message.reply('❌ Số xu không hợp lệ! Ví dụ: `xbank @user 50k` hoặc `xbank @user -10k`.');
    const newBal = addXu(target.id, amount);
    return message.reply(`✅ **[Admin]** Đã **${amount > 0 ? 'cộng' : 'trừ'} ${Math.abs(amount).toLocaleString()} xu** ${amount > 0 ? 'cho' : 'của'} **${target.username}**. Số dư mới: **${newBal.toLocaleString()}** xu.`);
  }

  if (target.id === message.author.id) return message.reply('❌ Không thể tự chuyển xu cho chính mình!');
  const senderBal = getXu(message.author.id);
  const amount = ['all', 'allin'].includes(rawAmount.toLowerCase()) ? senderBal : parseXuInput(rawAmount, false);
  if (amount === null || amount <= 0) return message.reply('❌ Số xu chuyển không hợp lệ! Ví dụ: `xbank @user 50k`.');
  if (amount > senderBal) return message.reply(`❌ Bạn không đủ xu để chuyển! Số dư hiện tại: **${senderBal.toLocaleString()}** xu.`);
  const newSenderBal = addXu(message.author.id, -amount);
  const newTargetBal = addXu(target.id, amount);
  return message.reply(`✅ **${message.author.username}** đã chuyển **${amount.toLocaleString()} xu** cho **${target.username}**!\n💰 Số dư của bạn: **${newSenderBal.toLocaleString()}** xu | **${target.username}**: **${newTargetBal.toLocaleString()}** xu.`);
}

module.exports = { handleBank };
