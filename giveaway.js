const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');
const config = require('./config');
const { syncToGitHub, pullFromGitHub } = require('./utils/githubSync');
const {
  GA_EMOJI_ID,
  getRiggedWinners,
  fetchAllParticipants,
  filterByRole,
  parseEmbedInfo,
  pickWinners
} = require('./utils/gaHelper');

const dbPath = path.join(__dirname, 'giveaways.json');

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

function parseDuration(str) {
  const match = str.match(/^(\d+)([smhd])$/);
  if (!match) return null;
  const val = parseInt(match[1]);
  const unit = match[2];
  if (unit === 's') return val * 1000;
  if (unit === 'm') return val * 60 * 1000;
  if (unit === 'h') return val * 60 * 60 * 1000;
  if (unit === 'd') return val * 24 * 60 * 60 * 1000;
  return null;
}

module.exports = (client) => {
  const gaTimers = new Map();

  function loadLocalGiveaways() {
    if (fs.existsSync(dbPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        for (const [id, data] of Object.entries(raw)) {
          client.activeGiveaways.set(id, data);
        }
      } catch (e) {}
    } else {
      fs.writeFileSync(dbPath, JSON.stringify({}, null, 2), 'utf8');
    }
  }

  function saveGiveaways() {
    const obj = {};
    for (const [id, data] of client.activeGiveaways.entries()) {
      obj[id] = data;
    }
    fs.writeFileSync(dbPath, JSON.stringify(obj, null, 2), 'utf8');
    syncToGitHub(obj, 'giveaways.json');
  }

  client.saveGiveaways = saveGiveaways;

  async function finishGiveaway(messageId) {
    if (gaTimers.has(messageId)) {
      clearTimeout(gaTimers.get(messageId));
      gaTimers.delete(messageId);
    }

    const gaData = client.activeGiveaways.get(messageId);
    if (!gaData) return;

    client.activeGiveaways.delete(messageId);
    saveGiveaways();

    const channel = await client.channels.fetch(gaData.channelId).catch(() => null);
    if (!channel) return;

    const msg = await channel.messages.fetch(gaData.messageId).catch(() => null);
    if (!msg) return;

    const participants = await fetchAllParticipants(msg, GA_EMOJI_ID);
    const validParticipants = await filterByRole(channel.guild, participants, gaData.roleId);
    const riggedList = getRiggedWinners();

    if (validParticipants.length === 0 && riggedList.length === 0) {
      if (msg.embeds && msg.embeds[0]) {
        const endedEmbed = EmbedBuilder.from(msg.embeds[0]).setDescription(
          msg.embeds[0].description.replace(/(<:emoji_12:1571876066321235988> \*\*Còn lại:\*\*|Còn lại:|<:emoji_12:1571876066321235988> \*\*Thời gian khai tiệc còn lại:\*\*).*$/m, '<:emoji_12:1571876066321235988> **Còn lại:** Tiệc đã kết thúc')
        );
        await msg.edit({ embeds: [endedEmbed] }).catch(() => {});
      }
      await channel.send('˚₊‧⊹ <:emoji_13:1571876068846211112> Dạ tiệc kết thúc, món quà vẫn còn nằm lại trên bàn tiệc…. ⊹‧₊˚').catch(() => {});
      return;
    }

    const winners = pickWinners(validParticipants, gaData.winnerCount);
    const winnerMentions = winners.map(id => `<@${id}>`).join(', ');

    if (msg.embeds && msg.embeds[0]) {
      const endedEmbed = EmbedBuilder.from(msg.embeds[0]).setDescription(
        msg.embeds[0].description.replace(/(<:emoji_12:1571876066321235988> \*\*Còn lại:\*\*|Còn lại:|<:emoji_12:1571876066321235988> \*\*Thời gian khai tiệc còn lại:\*\*).*$/m, `<:emoji_12:1571876066321235988> **Còn lại:** Tiệc đã kết thúc\n<:emoji_31:1571877258887438426> **Người trúng:** ${winnerMentions}`)
      );
      await msg.edit({ embeds: [endedEmbed] }).catch(() => {});
    }

    await channel.send(`˚₊‧⊹ <:emoji_13:1571876068846211112> Rượu vang được nâng lên, xin chúc mừng ${winnerMentions} đã trở thành chủ nhân của món quà __**${gaData.prize}**__ ⊹‧₊˚`).catch(() => {});
  }

  function scheduleGiveaway(gaData) {
    if (gaTimers.has(gaData.messageId)) {
      clearTimeout(gaTimers.get(gaData.messageId));
    }
    const remainingMs = gaData.endsAt - Date.now();
    if (remainingMs <= 0) {
      finishGiveaway(gaData.messageId);
    } else {
      const MAX_TIMEOUT = 2147483647;
      if (remainingMs > MAX_TIMEOUT) {
        const timer = setTimeout(() => scheduleGiveaway(gaData), MAX_TIMEOUT);
        gaTimers.set(gaData.messageId, timer);
      } else {
        const timer = setTimeout(() => finishGiveaway(gaData.messageId), remainingMs);
        gaTimers.set(gaData.messageId, timer);
      }
    }
  }

  loadLocalGiveaways();

  client.once('ready', async () => {
    const githubData = await pullFromGitHub('giveaways.json', dbPath);
    if (githubData && typeof githubData === 'object') {
      client.activeGiveaways.clear();
      for (const [id, data] of Object.entries(githubData)) {
        client.activeGiveaways.set(id, data);
      }
    }
    if (client.activeGiveaways.size > 0) {
      console.log(`🔄 [Giveaway] Đang khôi phục ${client.activeGiveaways.size} Giveaway đang chạy sau khi khởi động lại...`);
      for (const gaData of client.activeGiveaways.values()) {
        if (!gaData.guildId && gaData.channelId) {
          const ch = client.channels.cache.get(gaData.channelId);
          if (ch && ch.guildId) gaData.guildId = ch.guildId;
        }
        scheduleGiveaway(gaData);
      }
    }
  });

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'ga') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền tạo Giveaway!**');

      let roleRequirement = null;
      let argIndex = 0;

      if (message.mentions.roles.size > 0) {
        roleRequirement = message.mentions.roles.first();
        argIndex++;
      }

      const winnerCount = parseInt(args[argIndex]);
      const durationStr = args[argIndex + 1];
      const gaAmount = parseInt(args[argIndex + 2]);
      const prize = args.slice(argIndex + 3).join(' ');

      if (!winnerCount || !durationStr || !gaAmount || !prize) {
        return message.reply('❌ **Cú pháp hợp lệ:** `xga [@Role] <số_người_win> <thời_gian> <số_lượng_ga_push_ra_trong_1_lần> <phần_thưởng>`\n*Ví dụ:* `xga 1 24h 10 nd`');
      }

      const durationMs = parseDuration(durationStr);
      if (!durationMs) return message.reply('❌ Thời gian không hợp lệ! Dùng ký tự: `s`, `m`, `h`, `d`.');

      if (gaAmount > 50) return message.reply('❌ Để tránh bị Discord chặn, bạn chỉ nên spam tối đa 50 GA một lần thôi nhé!');

      const endsAt = Date.now() + durationMs;

      if (message.deletable) message.delete().catch(() => {});

      for (let i = 0; i < gaAmount; i++) {
        const gaEmbed = new EmbedBuilder()
          .setTitle('WINE GIVEAWAY')
          .setDescription(
            `✧ Một ly vang đỏ, một món quà dành cho vị khách hữu duyên.\n\n` +
            `**Chủ Tiệc:** <@${message.author.id}>\n` +
            `**Điều kiện:** ${roleRequirement ? `<@&${roleRequirement.id}>` : 'Everyone'}\n` +
            `**Phần quà:** ${prize}\n` +
            `**Còn lại:** <t:${Math.floor(endsAt / 1000)}:R>`
          )
          .setColor(0xC7A9C9);

        if (config.GA_THUMBNAIL) gaEmbed.setThumbnail(config.GA_THUMBNAIL);
        if (config.GA_GIF) gaEmbed.setImage(config.GA_GIF);

        const gaMessage = await message.channel.send({ embeds: [gaEmbed] });
        await gaMessage.react(GA_EMOJI_ID).catch(() => {});

        const gaData = {
          messageId: gaMessage.id,
          guildId: message.guild.id,
          channelId: message.channel.id,
          hostId: message.author.id,
          prize,
          winnerCount,
          roleId: roleRequirement ? roleRequirement.id : null,
          endsAt
        };

        client.activeGiveaways.set(gaMessage.id, gaData);
        scheduleGiveaway(gaData);

        if (gaAmount > 1) await new Promise(resolve => setTimeout(resolve, 500));
      }

      saveGiveaways();
    }

    if (command === 'end') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền kết thúc GA!**');

      let msgId = args[0];
      if (message.reference && message.reference.messageId) msgId = message.reference.messageId;
      if (!msgId) return message.reply('❌ Hãy **Reply** vào tin nhắn thông báo Giveaway cần kết thúc!');

      try {
        const repliedMsg = await message.channel.messages.fetch(msgId).catch(() => null);
        if (!repliedMsg) return message.reply('❌ Không tìm thấy tin nhắn này trong kênh!');
        await repliedMsg.fetch();

        const savedGa = client.activeGiveaways.get(repliedMsg.id);
        const embedInfo = parseEmbedInfo(repliedMsg.embeds[0]);

        const prizeName = savedGa ? savedGa.prize : (embedInfo.prize || "phần quà bí mật");
        const winnerCount = savedGa ? savedGa.winnerCount : 1;
        const roleId = savedGa ? savedGa.roleId : embedInfo.roleId;

        if (gaTimers.has(repliedMsg.id)) {
          clearTimeout(gaTimers.get(repliedMsg.id));
          gaTimers.delete(repliedMsg.id);
        }
        if (client.activeGiveaways.has(repliedMsg.id)) {
          client.activeGiveaways.delete(repliedMsg.id);
          saveGiveaways();
        }

        let participants = await fetchAllParticipants(repliedMsg, GA_EMOJI_ID);
        participants = await filterByRole(message.guild, participants, roleId);
        const riggedList = getRiggedWinners();

        if (participants.length === 0 && riggedList.length === 0) {
          if (repliedMsg.embeds[0]) {
            const newEmbed = EmbedBuilder.from(repliedMsg.embeds[0]);
            if (newEmbed.data.description) {
              const newDesc = newEmbed.data.description.replace(/(<:emoji_12:1571876066321235988> \*\*Còn lại:\*\*|\*\*Còn lại:\*\*|Còn lại:|<:emoji_12:1571876066321235988> \*\*Thời gian khai tiệc còn lại:\*\*).*$/m, '**Còn lại:** Tiệc đã kết thúc');
              newEmbed.setDescription(newDesc);
            }
            await repliedMsg.edit({ embeds: [newEmbed] });
          }
          return message.channel.send('˚₊‧⊹ Dạ tiệc kết thúc, món quà vẫn còn nằm lại trên bàn tiệc…. ⊹‧₊˚');
        }

        const winners = pickWinners(participants, winnerCount);
        const winnerMentions = winners.map(id => `<@${id}>`).join(', ');

        if (repliedMsg.embeds.length > 0) {
          const newEmbed = EmbedBuilder.from(repliedMsg.embeds[0]);
          if (newEmbed.data.description) {
            const newDesc = newEmbed.data.description.replace(/(<:emoji_12:1571876066321235988> \*\*Còn lại:\*\*|\*\*Còn lại:\*\*|Còn lại:|<:emoji_12:1571876066321235988> \*\*Thời gian khai tiệc còn lại:\*\*).*$/m, `**Còn lại:** Tiệc đã kết thúc\n**Người trúng:** ${winnerMentions}`);
            newEmbed.setDescription(newDesc);
          }
          await repliedMsg.edit({ embeds: [newEmbed] });
        }

        return message.channel.send(`˚₊‧⊹ Rượu vang được nâng lên, xin chúc mừng ${winnerMentions} đã trở thành chủ nhân của món quà __**${prizeName}**__ ⊹‧₊˚`);
      } catch (err) {
        return message.reply('❌ Lỗi kết thúc Giveaway!');
      }
    }
  });
};
