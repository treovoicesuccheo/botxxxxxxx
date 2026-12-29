const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('./config');

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX || 'x')) return;
    const args = message.content.slice((config.PREFIX || 'x').length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'avt' || command === 'check') {
      let targetMember = message.mentions.members.first();
      if (!targetMember && message.reference && message.reference.messageId) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          targetMember = await message.guild.members.fetch(repliedMsg.author.id).catch(() => null);
        } catch (err) {}
      }
      if (!targetMember) targetMember = message.member;
      const targetUser = await targetMember.user.fetch({ force: true }).catch(() => targetMember.user);
      const gAvatar = targetUser.displayAvatarURL({ dynamic: true, size: 1024 });
      const serverAvatar = targetMember.avatar ? targetMember.displayAvatarURL({ dynamic: true, size: 1024 }) : gAvatar;
      const embed = new EmbedBuilder().setTitle(`🖼️ Hồ Sơ: ${targetUser.tag}`).setImage(serverAvatar).setDescription(`• **ID:** \`${targetUser.id}\`\n• **Chế độ:** \`Server (Avatar)\``).setColor(0xC7A9C9);
      const authorId = message.author.id;
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`prof_server_${targetUser.id}_${authorId}`).setLabel('Server').setStyle(ButtonStyle.Secondary).setDisabled(true),
        new ButtonBuilder().setCustomId(`prof_sbanner_${targetUser.id}_${authorId}`).setLabel('Banner (Server)').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`prof_global_${targetUser.id}_${authorId}`).setLabel('Global').setStyle(ButtonStyle.Secondary)
      );
      return message.channel.send({ embeds: [embed], components: [row] });
    }
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith('prof_')) return;
    try {
      const [, type, userId, ownerId] = interaction.customId.split('_');
      if (interaction.user.id !== ownerId) return interaction.reply({ content: '❌ **Bạn không phải là người gọi lệnh này!**', ephemeral: true });
      const member = await interaction.guild.members.fetch(userId).catch(() => null);
      if (!member) return interaction.reply({ content: '❌ Không tìm thấy thành viên trong server!', ephemeral: true });
      const user = await member.user.fetch({ force: true }).catch(() => member.user);
      const gAvatar = user.displayAvatarURL({ dynamic: true, size: 1024 });
      const gBanner = user.bannerURL({ dynamic: true, size: 1024 });
      const sAvatar = member.avatar ? member.displayAvatarURL({ dynamic: true, size: 1024 }) : gAvatar;
      const sBanner = member.bannerURL({ dynamic: true, size: 1024 }) || gBanner;
      const embed = new EmbedBuilder().setTitle(`🖼️ Hồ Sơ: ${user.tag}`).setColor(0xC7A9C9);
      let b1, b2, b3;
      if (type === 'server') {
        embed.setImage(sAvatar).setDescription(`• **ID:** \`${userId}\`\n• **Chế độ:** \`Server (Avatar)\``);
        b1 = new ButtonBuilder().setCustomId(`prof_server_${userId}_${ownerId}`).setLabel('Server').setStyle(ButtonStyle.Secondary).setDisabled(true);
        b2 = new ButtonBuilder().setCustomId(`prof_sbanner_${userId}_${ownerId}`).setLabel('Banner (Server)').setStyle(ButtonStyle.Secondary);
        b3 = new ButtonBuilder().setCustomId(`prof_global_${userId}_${ownerId}`).setLabel('Global').setStyle(ButtonStyle.Secondary);
      } else if (type === 'sbanner') {
        embed.setImage(sBanner || sAvatar).setDescription(`• **ID:** \`${userId}\`\n• **Chế độ:** \`Server (Banner)\``);
        b1 = new ButtonBuilder().setCustomId(`prof_server_${userId}_${ownerId}`).setLabel('Server').setStyle(ButtonStyle.Secondary);
        b2 = new ButtonBuilder().setCustomId(`prof_sbanner_${userId}_${ownerId}`).setLabel('Banner (Server)').setStyle(ButtonStyle.Secondary).setDisabled(true);
        b3 = new ButtonBuilder().setCustomId(`prof_global_${userId}_${ownerId}`).setLabel('Global').setStyle(ButtonStyle.Secondary);
      } else if (type === 'global' || type === 'gavatar') {
        embed.setImage(gAvatar).setDescription(`• **ID:** \`${userId}\`\n• **Chế độ:** \`Global (Avatar cá nhân)\``);
        b1 = new ButtonBuilder().setCustomId(`prof_gavatar_${userId}_${ownerId}`).setLabel('Global Avatar').setStyle(ButtonStyle.Secondary).setDisabled(true);
        b2 = new ButtonBuilder().setCustomId(`prof_gbanner_${userId}_${ownerId}`).setLabel('Banner (Global)').setStyle(ButtonStyle.Secondary);
        b3 = new ButtonBuilder().setCustomId(`prof_server_${userId}_${ownerId}`).setLabel('Server').setStyle(ButtonStyle.Secondary);
      } else if (type === 'gbanner') {
        embed.setImage(gBanner || gAvatar).setDescription(`• **ID:** \`${userId}\`\n• **Chế độ:** \`Global (Banner cá nhân)\``);
        b1 = new ButtonBuilder().setCustomId(`prof_gavatar_${userId}_${ownerId}`).setLabel('Global Avatar').setStyle(ButtonStyle.Secondary);
        b2 = new ButtonBuilder().setCustomId(`prof_gbanner_${userId}_${ownerId}`).setLabel('Banner (Global)').setStyle(ButtonStyle.Secondary).setDisabled(true);
        b3 = new ButtonBuilder().setCustomId(`prof_server_${userId}_${ownerId}`).setLabel('Server').setStyle(ButtonStyle.Secondary);
      }
      return await interaction.update({ embeds: [embed], components: [new ActionRowBuilder().addComponents(b1, b2, b3)] });
    } catch (err) {}
  });
};
