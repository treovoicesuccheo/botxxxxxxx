const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getXu, addXu, parseAndLockBet } = require('./database');

function calcMineMultiplier(opened, minesCount) {
  if (opened === 0) return 1.0;
  let prob = 1.0;
  for (let step = 0; step < opened; step++) prob *= (9 - minesCount - step) / (9 - step);
  return Math.round((0.97 / prob) * 100) / 100;
}

async function handleMine(message, args) {
  const minesCount = args[2] !== undefined ? parseInt(args[2], 10) : 3;
  if (isNaN(minesCount) || minesCount < 1 || minesCount > 8) return message.reply('❌ Số bom phải từ **1** đến **8** (bàn 3×3 gồm 9 ô). Ví dụ: `xmine 5k 3`');
  const bet = parseAndLockBet(message, args[1]);
  if (bet === null) return;
  const allIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = allIndices.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [allIndices[i], allIndices[j]] = [allIndices[j], allIndices[i]]; }
  const mines = new Set(allIndices.slice(0, minesCount));
  const revealed = new Set();
  let multiplier = 1.0, finished = false;
  const buildComponents = (revealAll = false, hitIdx = null, cashedOut = false) => {
    const rows = [];
    for (let r = 0; r < 3; r++) {
      const row = new ActionRowBuilder();
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const btn = new ButtonBuilder().setCustomId(`mine_${idx}`);
        if (revealAll) {
          btn.setDisabled(true);
          if (mines.has(idx)) btn.setEmoji('💣').setStyle(idx === hitIdx ? ButtonStyle.Danger : ButtonStyle.Secondary);
          else if (revealed.has(idx)) btn.setEmoji('💎').setStyle(ButtonStyle.Primary);
          else btn.setLabel('·').setStyle(ButtonStyle.Secondary);
        } else if (revealed.has(idx)) btn.setEmoji('💎').setStyle(ButtonStyle.Primary).setDisabled(true);
        else btn.setLabel('?').setStyle(ButtonStyle.Secondary);
        row.addComponents(btn);
      }
      rows.push(row);
    }
    const canCashout = !revealAll && revealed.size > 0;
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('mine_cashout').setLabel('Rút tiền').setEmoji('💰').setStyle(cashedOut ? ButtonStyle.Success : (canCashout ? ButtonStyle.Primary : ButtonStyle.Secondary)).setDisabled(!canCashout)));
    return rows;
  };
  const buildEmbed = (statusText, color, footerText = null) => {
    const payout = revealed.size > 0 ? Math.floor(bet * multiplier) : bet;
    const embed = new EmbedBuilder().setTitle(`💣 Mines 3×3 (${minesCount} bom)`).setDescription(statusText).setColor(color).addFields({ name: 'Cược', value: `**${bet.toLocaleString()}** xu`, inline: true }, { name: 'Hệ số', value: `**x${multiplier.toFixed(2)}**`, inline: true }, { name: 'Tiền nhận nếu rút', value: `**${payout.toLocaleString()}** xu`, inline: true });
    if (footerText) embed.setFooter({ text: footerText });
    return embed;
  };
  const replyMsg = await message.reply({ embeds: [buildEmbed('Bấm vào các ô `?` để tìm 💎, tránh 💣!', 0x5865f2)], components: buildComponents(false) });
  const collector = replyMsg.createMessageComponentCollector({ time: 90000 });
  collector.on('collect', async (i) => {
    if (i.user.id !== message.author.id) return i.reply({ content: '❌ Đây không phải bàn mìn của bạn!', ephemeral: true });
    if (finished) return;
    if (i.customId === 'mine_cashout') {
      if (revealed.size === 0) return;
      finished = true; collector.stop('cashout');
      const payout = Math.floor(bet * multiplier);
      const newBal = addXu(message.author.id, payout);
      return i.update({ embeds: [buildEmbed(`💰 **Rút tiền thành công!** Bạn nhận được **${payout.toLocaleString()}** xu.`, 0x2ecc71, `Số dư hiện tại: ${newBal.toLocaleString()} xu`)], components: buildComponents(true, null, true) });
    }
    const idx = parseInt(i.customId.replace('mine_', ''), 10);
    if (revealed.has(idx)) return;
    if (mines.has(idx)) {
      finished = true; collector.stop('boom');
      return i.update({ embeds: [buildEmbed(`💥 **BÙM!** Bạn đạp trúng bom và mất **${bet.toLocaleString()}** xu.`, 0xe74c3c, `Số dư hiện tại: ${getXu(message.author.id).toLocaleString()} xu`)], components: buildComponents(true, idx) });
    }
    revealed.add(idx); multiplier = calcMineMultiplier(revealed.size, minesCount);
    if (revealed.size >= 9 - minesCount) {
      finished = true; collector.stop('win_all');
      const payout = Math.floor(bet * multiplier);
      const newBal = addXu(message.author.id, payout);
      return i.update({ embeds: [buildEmbed(`🏆 **Phá đảo toàn bộ ô an toàn!** Nhận **${payout.toLocaleString()}** xu.`, 0x2ecc71, `Số dư hiện tại: ${newBal.toLocaleString()} xu`)], components: buildComponents(true, null, true) });
    }
    return i.update({ embeds: [buildEmbed('Chọn ô tiếp theo hoặc bấm **💰 Rút tiền**.', 0x5865f2)], components: buildComponents(false) });
  });
  collector.on('end', async (_, reason) => {
    if (finished || reason !== 'time') return;
    finished = true;
    const payout = revealed.size > 0 ? Math.floor(bet * multiplier) : bet;
    const newBal = addXu(message.author.id, payout);
    await replyMsg.edit({ embeds: [buildEmbed(`⌛ Hết giờ — ${revealed.size > 0 ? 'tự động rút' : 'hoàn lại'} **${payout.toLocaleString()}** xu.`, 0x95a5a6, `Số dư hiện tại: ${newBal.toLocaleString()} xu`)], components: buildComponents(true, null, revealed.size > 0) }).catch(() => {});
  });
}

module.exports = { handleMine };
