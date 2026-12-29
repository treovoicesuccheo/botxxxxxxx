const { EmbedBuilder } = require('discord.js');
const config = require('./config');

const ADMIN_IDS = ['1247253243336069264', '1173115241274560566'];

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

function parseCustomDuration(str) {
  if (!str) return null;
  const regex = /(\d+)\s*([smhd])/gi;
  let match, totalMs = 0, found = false;
  while ((match = regex.exec(str)) !== null) {
    found = true;
    const value = parseInt(match[1]);
    const unit = match[2].toLowerCase();
    if (unit === 's') totalMs += value * 1000;
    else if (unit === 'm') totalMs += value * 60 * 1000;
    else if (unit === 'h') totalMs += value * 60 * 60 * 1000;
    else if (unit === 'd') totalMs += value * 24 * 60 * 60 * 1000;
  }
  return found && totalMs > 0 ? totalMs : null;
}

function formatTimeLeft(msLeft) {
  if (msLeft <= 0) return 'Tiệc đã kết thúc';
  const s = Math.floor((msLeft / 1000) % 60);
  const m = Math.floor((msLeft / (1000 * 60)) % 60);
  const h = Math.floor((msLeft / (1000 * 60 * 60)) % 24);
  const d = Math.floor(msLeft / (1000 * 60 * 60 * 24));
  let res = '';
  if (d > 0) res += `${d} ngày `;
  if (h > 0) res += `${h} giờ `;
  if (m > 0) res += `${m} phút `;
  res += `${s} giây`;
  return res.trim();
}

async function getTargetMember(message) {
  let member = message.mentions.members.first();
  let argsShift = 1;
  if (!member && message.reference && message.reference.messageId) {
    try {
      const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
      member = await message.guild.members.fetch(repliedMsg.author.id);
      argsShift = 0;
    } catch (err) {}
  }
  return { member, argsShift };
}

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // ================= LỆNH CLEAR =================
    if (command === 'clear') {
      if (!isGAAdmin(message.member)) return message.reply(' **Hong xóa cho cậu đâu**');

      let messagesToDelete = [];
      let totalFetched = 0;

      if (message.reference && message.reference.messageId) {
        const targetId = message.reference.messageId;
        let lastId = message.id;
        let found = false;

        messagesToDelete.push(message);
        const waitMsg = await message.channel.send('Đợi bé xíu');

        while (totalFetched < 500 && !found) {
          const fetchLimit = Math.min(100, 500 - totalFetched);
          if (fetchLimit <= 0) break;

          const fetched = await message.channel.messages.fetch({ limit: fetchLimit, before: lastId });
          if (fetched.size === 0) break;

          for (const msg of fetched.values()) {
            messagesToDelete.push(msg);
            totalFetched++;
            if (msg.id === targetId) {
              found = true;
              break;
            }
          }
          lastId = fetched.last().id;
        }

        if (!found) {
          await waitMsg.delete().catch(() => {});
          return message.reply('Nhiều quá, bé hong xóa hết được :<');
        }

        await waitMsg.delete().catch(() => {});
      } else {
        const amount = parseInt(args[0]);
        if (isNaN(amount) || amount <= 0) {
          return message.reply(' **Cú pháp:** `xclear <1-500>`');
        }
        if (amount > 500) {
          return message.reply(' ** Bé chỉ xóa được tối đa 500 tin nhắn thui ạ **');
        }

        let lastId = message.id;
        messagesToDelete.push(message);

        while (totalFetched < amount) {
          const fetchLimit = Math.min(100, amount - totalFetched);
          const fetched = await message.channel.messages.fetch({ limit: fetchLimit, before: lastId });
          if (fetched.size === 0) break;

          for (const msg of fetched.values()) {
            messagesToDelete.push(msg);
            totalFetched++;
          }
          lastId = fetched.last().id;
        }
      }

      try {
        let deletedCount = 0;
        for (let i = 0; i < messagesToDelete.length; i += 100) {
          const chunk = messagesToDelete.slice(i, i + 100);
          const deleted = await message.channel.bulkDelete(chunk, true);
          deletedCount += deleted.size;

          if (messagesToDelete.length > 100) {
            await new Promise(r => setTimeout(r, 1000));
          }
        }

        const confirm = await message.channel.send(`Bé xóa xong rui nha, tận ${Math.max(0, deletedCount - 1)} tin nhắn lận đó!**`);
        setTimeout(() => confirm.delete().catch(() => {}), 3000);
      } catch (err) {
        console.error(err);
        message.channel.send('❌ **Lỗi:** Không thể xóa một số tin nhắn (Có thể do tin nhắn đã cũ hơn 14 ngày)!');
      }
      return;
    }

    // ================= MUTE =================
    if (command === 'mute') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
      const { member: targetUser, argsShift } = await getTargetMember(message);
      if (!targetUser) return message.reply('❌ **Cú pháp:** `@mention` hoặc **Reply** rồi gõ `xmute <thời_gian> [lý_do]`');

      if (ADMIN_IDS.includes(targetUser.id)) {
        return message.reply('⚠️ Không thể mute người dùng này vì họ là Admin hệ thống!');
      }

      const durationMs = parseCustomDuration(args[argsShift]);
      if (!durationMs) return message.reply('❌ **Thời gian không hợp lệ!**');
      const reason = args.slice(argsShift + 1).join(' ') || 'Không có lý do';
      try {
        await targetUser.timeout(durationMs, reason);
        const embed = new EmbedBuilder().setAuthor({ name: '🔇 MUTE', iconURL: message.guild.iconURL({ dynamic: true }) }).setDescription(`• **Phạt:** <@${targetUser.id}>\n• **Thời gian:** \`${formatTimeLeft(durationMs)}\`\n• **Lý do:** ${reason}`).setColor(0xC7A9C9);
        return message.channel.send({ embeds: [embed] });
      } catch (err) { message.reply('❌ Không thể Mute người này!'); }
    }

    // ================= UNMUTE =================
    if (command === 'unmute') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
      const { member: targetUser, argsShift } = await getTargetMember(message);
      if (!targetUser) return message.reply('❌ **Cú pháp:** `@mention` hoặc **Reply** rồi gõ `xunmute [lý_do]`');
      const reason = args.slice(argsShift).join(' ') || 'Không có lý do';
      try {
        await targetUser.timeout(null, reason);
        const embed = new EmbedBuilder().setAuthor({ name: '🔊 UNMUTE', iconURL: message.guild.iconURL({ dynamic: true }) }).setDescription(`• **Gỡ Mute:** <@${targetUser.id}>\n• **Lý do:** ${reason}`).setColor(0x2ECC71);
        return message.channel.send({ embeds: [embed] });
      } catch (err) { message.reply('❌ Không thể Unmute người này!'); }
    }

    // ================= BAN =================
    if (command === 'ban') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
      const { member: targetUser, argsShift } = await getTargetMember(message);
      if (!targetUser) return message.reply('❌ **Cú pháp:** `@mention` hoặc **Reply** rồi gõ `xban [lý_do]`');

      if (ADMIN_IDS.includes(targetUser.id)) {
        return message.reply('⚠️ Không thể ban người dùng này vì họ là Admin hệ thống!');
      }

      const reason = args.slice(argsShift).join(' ') || 'Không có lý do';
      try {
        await targetUser.ban({ reason });
        const embed = new EmbedBuilder().setAuthor({ name: '🔨 BAN', iconURL: message.guild.iconURL({ dynamic: true }) }).setDescription(`• **Bị Ban:** <@${targetUser.id}>\n• **Lý do:** ${reason}`).setColor(0xED4245);
        return message.channel.send({ embeds: [embed] });
      } catch (err) { message.reply('❌ Không thể Ban người này!'); }
    }

    // ================= UNBAN =================
    if (command === 'unban') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');

      const rawTarget = args[0];
      const userId = rawTarget ? rawTarget.replace(/[<@!>]/g, '').trim() : null;
      if (!userId || !/^\d{17,20}$/.test(userId)) {
        return message.reply('❌ **Cú pháp:** `xunban <user_id> [lý_do]`\n*Ví dụ:* `xunban 123456789012345678 ân xá`');
      }

      const reason = args.slice(1).join(' ') || 'Không có lý do';
      try {
        const banInfo = await message.guild.bans.fetch(userId).catch(() => null);
        if (!banInfo) {
          return message.reply('❌ Người dùng này hiện không nằm trong danh sách bị Ban của server!');
        }

        await message.guild.members.unban(userId, reason);
        const embed = new EmbedBuilder()
          .setAuthor({ name: '🕊️ UNBAN', iconURL: message.guild.iconURL({ dynamic: true }) })
          .setDescription(`• **Đã Gỡ Ban:** <@${userId}> (\`${banInfo.user.tag}\`)\n• **Lý do:** ${reason}`)
          .setColor(0x2ECC71);
        return message.channel.send({ embeds: [embed] });
      } catch (err) {
        console.error('Lỗi xunban:', err);
        return message.reply('❌ Không thể Unban người này (Kiểm tra lại quyền Ban Members của bot)!');
      }
    }
  });
};
