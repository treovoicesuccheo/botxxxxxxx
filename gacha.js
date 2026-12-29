const { EmbedBuilder } = require('discord.js');
const config = require('./config');
const cheatUsers = require('./role_user');

const cheatProgress = new Map();
function getValidPoolItems() { return config.GACHA_POOL.filter((item) => Boolean(item.id)); }
function spinNormalGacha() {
  const rand = Math.random() * 100;
  let cumulative = 0;
  for (const item of config.GACHA_POOL) {
    cumulative += item.weight;
    if (rand < cumulative) return item;
  }
  return config.GACHA_POOL[0];
}
function spinCheatGacha(userId, member) {
  const maxSpins = 7;
  const allRoleItems = getValidPoolItems();
  let state = cheatProgress.get(userId);
  if (!state) { state = { spins: 0, givenRoleIds: new Set() }; cheatProgress.set(userId, state); }
  let candidates = allRoleItems.filter((item) => !state.givenRoleIds.has(item.id) && !member.roles.cache.has(item.id));
  if (candidates.length === 0) {
    candidates = allRoleItems.filter((item) => !state.givenRoleIds.has(item.id));
    if (candidates.length === 0) { state.spins = 0; state.givenRoleIds.clear(); candidates = allRoleItems; }
  }
  state.spins += 1;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  state.givenRoleIds.add(chosen.id);
  if (state.spins >= maxSpins && state.givenRoleIds.size >= allRoleItems.length) cheatProgress.delete(userId);
  return chosen;
}

module.exports = (client) => {
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.content.toLowerCase().startsWith(config.PREFIX)) return;
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'rdrole') {
      const isAdmin = config.BOT_ADMIN_ID?.includes(message.author.id) || message.member.permissions.has('Administrator');
      if (!isAdmin && !message.member.roles.cache.has(config.REQUIRED_ROLE_ID)) return message.reply(`❌ **Thiếu Role yêu cầu!**`);
      try {
        const userId = message.author.id;
        const result = (Array.isArray(cheatUsers) && cheatUsers.includes(userId)) ? spinCheatGacha(userId, message.member) : spinNormalGacha();
        const commonTitle = '𝑹𝑶𝒀𝑨𝑳 𝑻𝑹𝑬𝑨𝑺𝑼𝑹𝑬𝑺';
        if (!result.id) {
          const story = config.FAIL_STORIES[Math.floor(Math.random() * config.FAIL_STORIES.length)];
          return message.channel.send({ embeds: [new EmbedBuilder().setTitle(commonTitle).setDescription(`**${story.title}**\n\n${story.desc.replace('{USER}', `<@${userId}>`)}`).setColor(0xc7a9c9)] });
        }
        await message.member.roles.add(result.id).catch(() => {});
        return message.channel.send({
          embeds: [new EmbedBuilder().setTitle(commonTitle).setDescription(`✧ ˚₊‧⊹ Chúc Mừng Đã Tìm Thấy Bảo Vật! ⊹‧₊˚\n\nNhà Sưu Tầm <@${userId}> vừa mở rương báu!\n\nBảo vật: <@&${result.id}>\nTrạng thái: Đã add role thành công`).setColor(0xc7a9c9)]
        });
      } catch (err) { message.reply('❌ Đã xảy ra lỗi!'); }
    }
  });
};
