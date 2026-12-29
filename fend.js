const config = require('./config');
const { EmbedBuilder } = require('discord.js');
const { GA_EMOJI_ID, getRiggedWinners, isGAAdmin, fetchAllParticipants, filterByRole, parseEmbedInfo, pickWinners } = require('./utils/gaHelper');

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'fend') {
      if (!isGAAdmin(message.member)) return message.reply('❌ Bạn không có quyền để end GA!');
      let msgId = args[0];
      if (message.reference && message.reference.messageId) msgId = message.reference.messageId;
      if (!msgId) return message.reply('❌ Hãy **Reply** tin nhắn GA bị kẹt và gõ lệnh, hoặc nhập ID tin nhắn!');
      try {
        const gaMessage = await message.channel.messages.fetch(msgId).catch(() => null);
        if (!gaMessage) return message.reply('❌ Không tìm thấy tin nhắn này trong kênh!');
        await gaMessage.fetch();
        const savedGa = client.activeGiveaways.get(gaMessage.id);
        const embedInfo = parseEmbedInfo(gaMessage.embeds[0]);
        const prizeName = savedGa ? savedGa.prize : (embedInfo.prize || "phần quà bí mật");
        const winnerCount = savedGa ? savedGa.winnerCount : 1;
        const roleId = savedGa ? savedGa.roleId : embedInfo.roleId;
        if (client.activeGiveaways.has(gaMessage.id)) {
          client.activeGiveaways.delete(gaMessage.id);
          if (typeof client.saveGiveaways === 'function') client.saveGiveaways();
        }
        let participants = await fetchAllParticipants(gaMessage, GA_EMOJI_ID);
        participants = await filterByRole(message.guild, participants, roleId);
        const riggedList = getRiggedWinners();
        if (participants.length === 0 && riggedList.length === 0) {
          if (gaMessage.embeds.length > 0) {
            const newEmbed = EmbedBuilder.from(gaMessage.embeds[0]);
            if (newEmbed.data.description) {
              newEmbed.setDescription(newEmbed.data.description.replace(/(\*\*Còn lại:\*\*|Còn lại:).*$/m, '**Còn lại:** Tiệc đã kết thúc'));
            }
            await gaMessage.edit({ embeds: [newEmbed] });
          }
          return message.channel.send('˚₊‧⊹ Dạ tiệc kết thúc, món quà vẫn còn nằm lại trên bàn tiệc…. ⊹‧₊˚');
        }
        const winners = pickWinners(participants, winnerCount);
        const winnerMentions = winners.map(id => `<@${id}>`).join(', ');
        if (gaMessage.embeds.length > 0) {
          const newEmbed = EmbedBuilder.from(gaMessage.embeds[0]);
          if (newEmbed.data.description) {
            newEmbed.setDescription(newEmbed.data.description.replace(/(\*\*Còn lại:\*\*|Còn lại:).*$/m, `**Còn lại:** Tiệc đã kết thúc\n**Người trúng:** ${winnerMentions}`));
          }
          await gaMessage.edit({ embeds: [newEmbed] });
        }
        return message.channel.send(`˚₊‧⊹ Rượu vang được nâng lên, xin chúc mừng ${winnerMentions} đã trở thành chủ nhân của món quà __**${prizeName}**__ ⊹‧₊˚`);
      } catch (err) {
        console.error("Lỗi xfend:", err);
        return message.reply('❌ Lỗi! Tin nhắn có thể đã bị xóa.');
      }
    }

    if (command === 'reroll' || command === 'garr') {
      if (!isGAAdmin(message.member)) return message.reply('❌ Bạn không có quyền để reroll!');
      let msgId = args[0];
      if (message.reference && message.reference.messageId) msgId = message.reference.messageId;
      if (!msgId) return message.reply('❌ **Reply** vào tin nhắn GA bị kẹt để bốc lại!');
      try {
        const gaMessage = await message.channel.messages.fetch(msgId).catch(() => null);
        if (!gaMessage) return message.reply('❌ Không tìm thấy tin nhắn!');
        await gaMessage.fetch();
        const savedGa = client.activeGiveaways.get(gaMessage.id);
        const { desc, roleId: embedRoleId, oldWinners } = parseEmbedInfo(gaMessage.embeds[0]);
        const roleId = savedGa ? savedGa.roleId : embedRoleId;
        const rerollCount = oldWinners.length > 0 ? oldWinners.length : (savedGa?.winnerCount || 1);
        let participants = await fetchAllParticipants(gaMessage, GA_EMOJI_ID);
        participants = participants.filter(id => !oldWinners.includes(id));
        participants = await filterByRole(message.guild, participants, roleId);
        const riggedForReroll = getRiggedWinners().filter(id => !oldWinners.includes(id));
        if (participants.length === 0 && riggedForReroll.length === 0) return message.reply('❌ Không còn ai mới đủ điều kiện trong danh sách để Reroll cả.');
        const winners = pickWinners(participants, rerollCount, riggedForReroll);
        const winnerMentions = winners.map(id => `<@${id}>`).join(', ');
        if (gaMessage.embeds.length > 0) {
          const newEmbed = EmbedBuilder.from(gaMessage.embeds[0]);
          if (desc.includes('**Người trúng:**')) newEmbed.setDescription(desc.replace(/(\*\*Người trúng:\*\*).*$/m, `$1 ${winnerMentions}`));
          else newEmbed.setDescription(desc.replace(/(\*\*Còn lại:\*\*|Còn lại:).*$/m, `**Còn lại:** Tiệc đã kết thúc\n**Người trúng:** ${winnerMentions}`));
          await gaMessage.edit({ embeds: [newEmbed] });
        }
        return message.channel.send(`˚₊‧⊹ Hương vị thay đổi, xin chúc mừng ${winnerMentions} trở thành chủ nhân mới của món quà…⊹‧₊˚`);
      } catch (err) {
        console.error("Lỗi reroll:", err);
        return message.reply('❌ Lỗi Reroll!');
      }
    }
  });
};
