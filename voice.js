const { joinVoiceChannel, VoiceConnectionStatus, entersState } = require('@discordjs/voice');
const config = require('./config');

function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}

module.exports = (client) => {
  client.on('voiceStateUpdate', (oldState, newState) => {
    const guildId = oldState.guild.id || newState.guild.id;
    const sData = client.serverVoices.get(guildId);
    if (!sData || !sData.channelId || sData.isPermanent) return;
    const channel = client.guilds.cache.get(guildId)?.channels.cache.get(sData.channelId);
    if (!channel) return;
    if (channel.members.filter(m => !m.user.bot).size === 0) {
      if (!sData.afkTimer) {
        sData.afkTimer = setTimeout(() => {
          if (sData.connection) sData.connection.destroy();
          client.serverVoices.delete(guildId);
        }, 5 * 60 * 1000);
      }
    } else if (sData.afkTimer) { clearTimeout(sData.afkTimer); sData.afkTimer = null; }
  });

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'join' || command === 'joinv') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
      let targetVoiceChannel = message.channel.isVoiceBased() ? message.channel : (message.channel.parentId ? message.guild.channels.cache.find(c => c.isVoiceBased() && c.parentId === message.channel.parentId) : null);
      if (!targetVoiceChannel && message.member.voice.channel) targetVoiceChannel = message.member.voice.channel;
      if (!targetVoiceChannel) return message.reply('❌ Hãy gõ lệnh khi đang ở trong phòng Voice!');
      const guildId = message.guild.id;
      try {
        const connection = joinVoiceChannel({ channelId: targetVoiceChannel.id, guildId, adapterCreator: message.guild.voiceAdapterCreator, selfDeaf: true, selfMute: true });
        connection.on(VoiceConnectionStatus.Disconnected, async () => {
          try { await Promise.race([entersState(connection, VoiceConnectionStatus.Signalling, 5_000), entersState(connection, VoiceConnectionStatus.Connecting, 5_000)]); }
          catch {
            const voiceData = client.serverVoices.get(guildId);
            if (voiceData && voiceData.connection && voiceData.connection.state.status !== 'destroyed') voiceData.connection.rejoin();
          }
        });
        client.serverVoices.set(guildId, { connection, isPermanent: command === 'joinv', channelId: targetVoiceChannel.id, masterName: message.member.displayName || message.author.username, afkTimer: null });
        return message.reply('Em bé đến đây ạa >.<');
      } catch (err) { console.error("Lỗi join voice:", err); return message.reply('❌ Lỗi, em bé hong vào rum đượcc'); }
    }

    if (command === 'out') {
      if (!isGAAdmin(message.member)) return message.reply('❌ **Bạn không có quyền!**');
      const guildId = message.guild.id;
      const existingVoice = client.serverVoices.get(guildId);
      if (!existingVoice) return message.reply('❌ Em bé đang rảnh, không ở trong voice nào cả!');
      existingVoice.connection.destroy();
      if (existingVoice.afkTimer) clearTimeout(existingVoice.afkTimer);
      client.serverVoices.delete(guildId);
      return message.reply('Em bé đi đây ạ :c');
    }
  });
};
