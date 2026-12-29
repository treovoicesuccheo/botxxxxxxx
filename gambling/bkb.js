const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { MIN_BET, MAX_BET, getXu, addXu, parseXuInput, parseAndLockBet } = require('./database');

const CHOICES = { bua: { label: '✊ Búa', beats: 'keo' }, keo: { label: '✌️ Kéo', beats: 'bao' }, bao: { label: '✋ Bao', beats: 'bua' } };

function createGameButtons(disabled = false, highlightPicks = []) {
  const picks = Array.isArray(highlightPicks) ? highlightPicks : [highlightPicks];
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('bkb_bua').setLabel('Búa').setEmoji('✊').setStyle(picks.includes('bua') ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId('bkb_keo').setLabel('Kéo').setEmoji('✌️').setStyle(picks.includes('keo') ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId('bkb_bao').setLabel('Bao').setEmoji('✋').setStyle(picks.includes('bao') ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(disabled)
  );
}

function parseMode(rawMode) {
  if (!rawMode) return { targetWins: 1, label: 'BO1' };
  const m = rawMode.toLowerCase();
  if (m === 'bo3') return { targetWins: 2, label: 'BO3 (Chạm 2)' };
  if (m === 'bo5') return { targetWins: 3, label: 'BO5 (Chạm 3)' };
  return null;
}

async function startBotMatch(message, bet, mode) {
  let playerScore = 0, botScore = 0, round = 1, finished = false;
  const buildEmbed = (desc, color = 0x5865f2, footer = null) => {
    const embed = new EmbedBuilder().setTitle(`✊✌️✋ Kéo Búa Bao vs Bot (${mode.label})`).setDescription(desc).setColor(color);
    if (mode.targetWins > 1) embed.addFields({ name: 'Tỷ số', value: `**${message.author.username}**: ${playerScore} — **Bot**: ${botScore}`, inline: false });
    if (footer) embed.setFooter({ text: footer });
    return embed;
  };
  const replyMsg = await message.reply({ embeds: [buildEmbed(`Bạn cược **${bet.toLocaleString()}** xu.\nChọn nước đi của bạn bên dưới:`)], components: [createGameButtons(false)] });
  const collector = replyMsg.createMessageComponentCollector({ time: 120000 });
  collector.on('collect', async (i) => {
    if (i.user.id !== message.author.id) return i.reply({ content: '❌ Đây không phải ván của bạn!', ephemeral: true });
    if (finished) return;
    const playerPick = i.customId.replace('bkb_', '');
    const keys = Object.keys(CHOICES);
    const botPick = keys[Math.floor(Math.random() * keys.length)];
    let roundText;
    if (playerPick === botPick) {
      roundText = `Ván ${round}: Cả hai đều ra **${CHOICES[playerPick].label}** (🤝 Hòa).`;
      if (mode.targetWins === 1) {
        finished = true; collector.stop('tie');
        const newBal = addXu(message.author.id, bet);
        return i.update({ embeds: [buildEmbed(`${roundText}\nHoàn lại **${bet.toLocaleString()}** xu.`, 0xf1c40f, `Số dư hiện tại: ${newBal.toLocaleString()} xu`)], components: [createGameButtons(true, [playerPick])] });
      }
    } else if (CHOICES[playerPick].beats === botPick) {
      playerScore++; roundText = `Ván ${round}: Bạn **${CHOICES[playerPick].label}** vs Bot **${CHOICES[botPick].label}** — ✅ Bạn thắng ván này!`;
    } else {
      botScore++; roundText = `Ván ${round}: Bạn **${CHOICES[playerPick].label}** vs Bot **${CHOICES[botPick].label}** — ❌ Bot thắng ván này!`;
    }
    if (playerScore >= mode.targetWins) {
      finished = true; collector.stop('win');
      const newBal = addXu(message.author.id, bet * 2);
      return i.update({ embeds: [buildEmbed(`${roundText}\n\n🎉 **CHÚC MỪNG!** Bạn thắng chung cuộc và nhận **+${bet.toLocaleString()}** xu!`, 0x2ecc71, `Số dư hiện tại: ${newBal.toLocaleString()} xu`)], components: [createGameButtons(true, [playerPick])] });
    }
    if (botScore >= mode.targetWins) {
      finished = true; collector.stop('lose');
      return i.update({ embeds: [buildEmbed(`${roundText}\n\n💸 **THUA RỒI!** Bot thắng chung cuộc, bạn mất **-${bet.toLocaleString()}** xu.`, 0xe74c3c, `Số dư hiện tại: ${getXu(message.author.id).toLocaleString()} xu`)], components: [createGameButtons(true, [playerPick])] });
    }
    round++;
    return i.update({ embeds: [buildEmbed(`${roundText}\n\nChọn nước đi cho **Ván ${round}**:`)], components: [createGameButtons(false, [playerPick])] });
  });
  collector.on('end', async (_, reason) => {
    if (finished || reason !== 'time') return;
    finished = true;
    const newBal = addXu(message.author.id, bet);
    await replyMsg.edit({ embeds: [buildEmbed(`⌛ Hết giờ! Trận đấu bị hủy và hoàn lại **${bet.toLocaleString()}** xu.`, 0x95a5a6, `Số dư hiện tại: ${newBal.toLocaleString()} xu`)], components: [createGameButtons(true)] }).catch(() => {});
  });
}

async function startPvpChallenge(message, opponent, bet, mode) {
  const challenger = message.author;
  const inviteRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('pvp_accept').setLabel('Chấp nhận').setEmoji('✅').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('pvp_decline').setLabel('Từ chối').setEmoji('❌').setStyle(ButtonStyle.Secondary)
  );
  const replyMsg = await message.reply({ content: `${opponent}`, embeds: [new EmbedBuilder().setTitle(`⚔️ Lời mời Kéo Búa Bao (${mode.label})`).setDescription(`**${challenger.username}** thách đấu **${opponent.username}** với mức cược **${bet.toLocaleString()}** xu!\n${opponent}, bạn có **45 giây** để chấp nhận hoặc từ chối.`).setColor(0xf1c40f)], components: [inviteRow] });
  const inviteCollector = replyMsg.createMessageComponentCollector({ time: 45000 });
  let accepted = false;
  inviteCollector.on('collect', async (i) => {
    if (i.user.id !== opponent.id) return i.reply({ content: '❌ Chỉ người bị thách đấu mới bấm được nút này!', ephemeral: true });
    if (i.customId === 'pvp_decline') { accepted = true; inviteCollector.stop('declined'); return i.update({ content: null, embeds: [new EmbedBuilder().setTitle('❌ Lời mời bị từ chối').setDescription(`**${opponent.username}** đã từ chối lời thách đấu.`).setColor(0xe74c3c)], components: [] }); }
    if (i.customId === 'pvp_accept') {
      if (getXu(challenger.id) < bet || getXu(opponent.id) < bet) { accepted = true; inviteCollector.stop('no_money'); return i.update({ content: null, embeds: [new EmbedBuilder().setDescription('❌ Một trong hai người không còn đủ xu!').setColor(0xe74c3c)], components: [] }); }
      accepted = true; inviteCollector.stop('accepted');
      addXu(challenger.id, -bet); addXu(opponent.id, -bet);
      await runPvpMatch(i, replyMsg, challenger, opponent, bet, mode);
    }
  });
  inviteCollector.on('end', async (_, reason) => {
    if (accepted || reason !== 'time') return;
    await replyMsg.edit({ content: null, embeds: [new EmbedBuilder().setTitle('⌛ Hết thời gian chờ').setDescription(`**${opponent.username}** không phản hồi lời thách đấu.`).setColor(0x95a5a6)], components: [] }).catch(() => {});
  });
}

async function runPvpMatch(acceptInteraction, replyMsg, p1, p2, bet, mode) {
  const scores = { [p1.id]: 0, [p2.id]: 0 };
  let picks = { [p1.id]: null, [p2.id]: null }, round = 1, finished = false;
  const buildEmbed = (desc, color = 0x5865f2, footer = null) => {
    const embed = new EmbedBuilder().setTitle(`⚔️ Kéo Búa Bao PvP (${mode.label})`).setDescription(desc).setColor(color);
    if (mode.targetWins > 1) embed.addFields({ name: 'Tỷ số', value: `**${p1.username}**: ${scores[p1.id]} — **${p2.username}**: ${scores[p2.id]}`, inline: false });
    if (footer) embed.setFooter({ text: footer });
    return embed;
  };
  await acceptInteraction.update({ content: null, embeds: [buildEmbed(`Kèo **${bet.toLocaleString()}** xu đã bắt đầu!\n**Ván 1:** Cả hai hãy bấm chọn nước đi bên dưới:`)], components: [createGameButtons(false)] });
  const matchCollector = replyMsg.createMessageComponentCollector({ time: 120000 });
  matchCollector.on('collect', async (i) => {
    if (i.user.id !== p1.id && i.user.id !== p2.id) return i.reply({ content: '❌ Đây không phải trận đấu của bạn!', ephemeral: true });
    if (finished) return;
    if (picks[i.user.id] !== null) return i.reply({ content: '⏳ Bạn đã chọn rồi, hãy chờ đối thủ!', ephemeral: true });
    picks[i.user.id] = i.customId.replace('bkb_', '');
    if (picks[p1.id] === null || picks[p2.id] === null) return i.update({ embeds: [buildEmbed(`✅ **${i.user.username}** đã chọn!\n⏳ Đang chờ **${picks[p1.id] === null ? p1.username : p2.username}**...`)], components: [createGameButtons(false)] });
    const p1Pick = picks[p1.id], p2Pick = picks[p2.id];
    picks = { [p1.id]: null, [p2.id]: null };
    let roundText;
    if (p1Pick === p2Pick) {
      roundText = `Ván ${round}: Cả hai đều ra **${CHOICES[p1Pick].label}** (🤝 Hòa).`;
      if (mode.targetWins === 1) {
        finished = true; matchCollector.stop('tie');
        addXu(p1.id, bet); addXu(p2.id, bet);
        return i.update({ embeds: [buildEmbed(`${roundText}\nHoàn lại **${bet.toLocaleString()}** xu cho cả hai.`, 0xf1c40f)], components: [createGameButtons(true, [p1Pick, p2Pick])] });
      }
    } else if (CHOICES[p1Pick].beats === p2Pick) { scores[p1.id]++; roundText = `Ván ${round}: **${p1.username}** (${CHOICES[p1Pick].label}) vs **${p2.username}** (${CHOICES[p2Pick].label}) — ✅ **${p1.username}** thắng!`; }
    else { scores[p2.id]++; roundText = `Ván ${round}: **${p1.username}** (${CHOICES[p1Pick].label}) vs **${p2.username}** (${CHOICES[p2Pick].label}) — ✅ **${p2.username}** thắng!`; }
    if (scores[p1.id] >= mode.targetWins || scores[p2.id] >= mode.targetWins) {
      finished = true; matchCollector.stop('finished');
      const winner = scores[p1.id] >= mode.targetWins ? p1 : p2;
      const loser = winner.id === p1.id ? p2 : p1;
      const winnerBal = addXu(winner.id, bet * 2);
      return i.update({ embeds: [buildEmbed(`${roundText}\n\n🎉 **${winner.username}** thắng chung cuộc và ăn **+${bet.toLocaleString()}** xu từ **${loser.username}**!`, 0x2ecc71, `Số dư mới của ${winner.username}: ${winnerBal.toLocaleString()} xu`)], components: [createGameButtons(true, [p1Pick, p2Pick])] });
    }
    round++;
    return i.update({ embeds: [buildEmbed(`${roundText}\n\n**Ván ${round}:** Cả hai hãy chọn nước đi tiếp theo!`)], components: [createGameButtons(false, [p1Pick, p2Pick])] });
  });
  matchCollector.on('end', async (_, reason) => {
    if (finished || reason !== 'time') return;
    finished = true; addXu(p1.id, bet); addXu(p2.id, bet);
    await replyMsg.edit({ embeds: [buildEmbed(`⌛ Hết giờ! Hoàn lại **${bet.toLocaleString()}** xu cho cả hai.`, 0x95a5a6)], components: [createGameButtons(true)] }).catch(() => {});
  });
}

async function handleBkb(message, args) {
  const opponent = message.mentions.users.first();
  if (opponent) {
    if (opponent.bot) return message.reply('❌ Muốn đấu với bot thì gõ `xbkb <cược>` (không cần tag bot).');
    if (opponent.id === message.author.id) return message.reply('❌ Không thể tự thách đấu chính mình!');
    const mode = parseMode(args[3]);
    if (!mode) return message.reply('❌ Chế độ không hợp lệ! Dùng `bo3` hoặc `bo5` (hoặc bỏ trống). Ví dụ: `xbkb @user 50k bo3`');
    const betArg = args[2];
    const p1Bal = getXu(message.author.id);
    if (!betArg) return message.reply('❌ Cú pháp: `xbkb <@user> <mức_cược> [bo3|bo5]` (từ `1k` đến `250k`).');
    const bet = ['all', 'allin'].includes(betArg.toLowerCase()) ? Math.min(p1Bal, MAX_BET) : parseXuInput(betArg, false);
    if (bet === null) return message.reply('❌ Số xu cược không hợp lệ (ví dụ: `1k`, `50k`, `all`).');
    if (bet < MIN_BET) return message.reply(`❌ Tiền cược tối thiểu là **${MIN_BET.toLocaleString()}** xu (1k).`);
    if (bet > MAX_BET) return message.reply(`❌ Tiền cược tối đa là **${MAX_BET.toLocaleString()}** xu (250k).`);
    if (bet > p1Bal) return message.reply(`❌ Bạn không đủ xu! Số dư hiện tại: **${p1Bal.toLocaleString()}** xu.`);
    const p2Bal = getXu(opponent.id);
    if (bet > p2Bal) return message.reply(`❌ **${opponent.username}** không đủ xu để nhận kèo này (hiện có **${p2Bal.toLocaleString()}** xu).`);
    return startPvpChallenge(message, opponent, bet, mode);
  }
  const mode = parseMode(args[2]);
  if (!mode) return message.reply('❌ Chế độ không hợp lệ! Dùng `bo3` hoặc `bo5` (hoặc bỏ trống). Ví dụ: `xbkb 50k bo3`');
  const bet = parseAndLockBet(message, args[1]);
  if (bet === null) return;
  return startBotMatch(message, bet, mode);
}

module.exports = { handleBkb };
