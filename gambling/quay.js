const { EmbedBuilder } = require('discord.js');
const { getXu, addXu, parseAndLockBet } = require('./database');

const WHEEL_COLORS = {
  xanh: { label: '🟢 Xanh', mult: 2,  weight: 50, color: 0x2ecc71 },
  vang: { label: '🟡 Vàng', mult: 3,  weight: 30, color: 0xf1c40f },
  tim:  { label: '🟣 Tím',  mult: 5,  weight: 20, color: 0x9b59b6 },
  do:   { label: '🔴 Đỏ',   mult: 10, weight: 10, color: 0xe74c3c }
};
const WHEEL_ALIASES = { xanh: 'xanh', green: 'xanh', vang: 'vang', vàng: 'vang', yellow: 'vang', tim: 'tim', tím: 'tim', purple: 'tim', do: 'do', đỏ: 'do', red: 'do' };

async function handleQuay(message, args) {
  const bet = parseAndLockBet(message, args[1]);
  if (bet === null) return;
  const pick = WHEEL_ALIASES[(args[2] || '').toLowerCase()];
  if (!pick) {
    addXu(message.author.id, bet);
    return message.reply('❌ Màu không hợp lệ! Hãy chọn: `xanh` (x2), `vang` (x3), `tim` (x5) hoặc `do` (x10). Ví dụ: `xquay 5k xanh`');
  }
  const pickInfo = WHEEL_COLORS[pick];
  const spinningMsg = await message.reply(`🎡 Đang quay vòng... (Bạn cược **${bet.toLocaleString()}** xu vào **${pickInfo.label} x${pickInfo.mult}**)`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const keys = Object.keys(WHEEL_COLORS);
  let roll = Math.random() * keys.reduce((sum, k) => sum + WHEEL_COLORS[k].weight, 0);
  let resultKey = keys[0];
  for (const k of keys) { roll -= WHEEL_COLORS[k].weight; if (roll <= 0) { resultKey = k; break; } }
  const resInfo = WHEEL_COLORS[resultKey];
  let desc, newBal, embedColor;
  if (pick === resultKey) {
    const payout = bet * resInfo.mult;
    newBal = addXu(message.author.id, payout);
    desc = `Vòng quay dừng ở: **${resInfo.label} (x${resInfo.mult})**\n🎉 **TRÚNG LỚN!** Bạn nhận được **${payout.toLocaleString()}** xu!`;
    embedColor = resInfo.color;
  } else {
    newBal = getXu(message.author.id);
    desc = `Vòng quay dừng ở: **${resInfo.label} (x${resInfo.mult})**\n💸 **Trượt rồi!** Bạn mất **${bet.toLocaleString()}** xu.`;
    embedColor = 0x2c3e50;
  }
  await spinningMsg.edit({ content: null, embeds: [new EmbedBuilder().setTitle('🎡 Kết quả Vòng Quay').setDescription(desc).setColor(embedColor).addFields({ name: 'Màu đã chọn', value: `${pickInfo.label} — **${bet.toLocaleString()}** xu`, inline: true }, { name: 'Số dư mới', value: `**${newBal.toLocaleString()}** xu`, inline: true })] });
}

module.exports = { handleQuay };
