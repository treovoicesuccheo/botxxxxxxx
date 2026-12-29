const path = require('path');
const config = require('../config');

const GA_EMOJI_ID = config.EMOJI_GA_ID || '1567468310419742810';
const rigFilePath = path.resolve(__dirname, '../rigWinners.js');

function getRiggedWinners() {
  try {
    delete require.cache[require.resolve(rigFilePath)];
    const list = require(rigFilePath);
    if (!Array.isArray(list)) return [];
    return list.map(id => String(id).trim()).filter(Boolean);
  } catch (e) { return []; }
}
function isGAAdmin(member) {
  if (!member) return false;
  const adminIds = Array.isArray(config.BOT_ADMIN_ID) ? config.BOT_ADMIN_ID : [config.BOT_ADMIN_ID];
  if (adminIds.includes(member.id)) return true;
  if (config.ALLOWED_ROLE_IDS && member.roles && member.roles.cache.some(r => config.ALLOWED_ROLE_IDS.includes(r.id))) return true;
  return false;
}
async function fetchAllParticipants(message, emojiId = GA_EMOJI_ID) {
  const reaction = message.reactions.cache.find(r => r.emoji.id === emojiId || r.emoji.name === emojiId);
  if (!reaction) return [];
  const participantSet = new Set();
  let lastId;
  while (true) {
    const options = { limit: 100 };
    if (lastId) options.after = lastId;
    const users = await reaction.users.fetch(options).catch(() => null);
    if (!users || users.size === 0) break;
    users.forEach(u => { if (!u.bot) participantSet.add(u.id); });
    if (users.size < 100) break;
    lastId = users.last().id;
  }
  return Array.from(participantSet);
}
async function filterByRole(guild, userIds, roleId) {
  if (!roleId || !guild) return userIds;
  const valid = [];
  for (const userId of userIds) {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (member && member.roles.cache.has(roleId)) valid.push(userId);
  }
  return valid;
}
function parseEmbedInfo(embed) {
  const desc = embed?.description || '';
  const prizeMatch = desc.match(/\*\*Phần quà:\*\*\s*(.*?)(?=\n|$)/);
  const roleMatch = desc.match(/\*\*Điều kiện:\*\*\s*<@&(\d+)>/);
  const winnerLineMatch = desc.match(/\*\*Người trúng:\*\*\s*(.+)/);
  const oldWinners = [];
  if (winnerLineMatch) {
    const mentionRegex = /<@!?(\d+)>/g;
    let match;
    while ((match = mentionRegex.exec(winnerLineMatch[1])) !== null) oldWinners.push(match[1]);
  }
  return { desc, prize: prizeMatch ? prizeMatch[1].trim() : null, roleId: roleMatch ? roleMatch[1] : null, oldWinners };
}
function pickWinners(pool, count, riggedOverride = null) {
  const riggedIds = Array.isArray(riggedOverride) ? riggedOverride : getRiggedWinners();
  const winners = [];
  for (const id of riggedIds) { if (winners.length < count && !winners.includes(id)) winners.push(id); }
  const remainingPool = pool.filter(id => !winners.includes(id));
  while (winners.length < count && remainingPool.length > 0) winners.push(remainingPool.splice(Math.floor(Math.random() * remainingPool.length), 1)[0]);
  return winners;
}

module.exports = { GA_EMOJI_ID, getRiggedWinners, isGAAdmin, fetchAllParticipants, filterByRole, parseEmbedInfo, pickWinners };
