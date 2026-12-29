const fs = require('fs');
const path = require('path');
const { syncToGitHub, pullFromGitHub } = require('./utils/githubSync');

const ADMIN_USER_IDS = [
  '1247253243336069264',
  '1173115241274560566',
];

const XACT_ALLOWED_ROLE_IDS = [
  '1539318114913620038',
  '1537508547234111639',
  '1537784243692769320',
  '1537784742022484108',
];

const EVENT_FILE = path.join(__dirname, 'active_events.json');
const MSG_LINK_REGEX = /https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/i;

let cachedData = null;

function ensureGuildBucket(data, guildId) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
  const raw = data[guildId];
  if (Array.isArray(raw)) {
    data[guildId] = { events: raw, manualGas: [] };
  } else if (!raw || typeof raw !== 'object') {
    data[guildId] = { events: [], manualGas: [] };
  } else {
    if (!Array.isArray(raw.events)) raw.events = [];
    if (!Array.isArray(raw.manualGas)) raw.manualGas = [];
  }
  return data[guildId];
}

function loadAllData() {
  if (cachedData) return cachedData;
  try {
    if (fs.existsSync(EVENT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(EVENT_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        cachedData = parsed;
        return cachedData;
      }
    }
  } catch (e) {
    console.error(`[xact] Lỗi đọc file ${EVENT_FILE}:`, e);
  }
  cachedData = {};
  return cachedData;
}

function saveAllData(data) {
  cachedData = data;
  fs.writeFileSync(EVENT_FILE, JSON.stringify(data, null, 2), 'utf8');
  syncToGitHub(data, 'active_events.json');
}

async function initActivityData() {
  const remote = await pullFromGitHub('active_events.json', EVENT_FILE);
  if (remote && typeof remote === 'object' && !Array.isArray(remote)) {
    cachedData = remote;
  } else {
    loadAllData();
  }
}

function getActiveGiveaways(guildId, giveawaysCollection) {
  if (!giveawaysCollection) return [];
  const now = Date.now();
  return Array.from(giveawaysCollection.entries())
    .map(([key, ga]) => (ga && typeof ga === 'object' ? { ...ga, _mapKey: key } : null))
    .filter((ga) => {
      if (!ga) return false;
      const gaGuild = ga.guildId || ga.guild_id;
      if (gaGuild && gaGuild !== guildId) return false;
      if (ga.ended === true || ga.isEnded === true) return false;
      const endTime = ga.endAt || ga.endTime || ga.endsAt || ga.expireAt;
      if (endTime && Number(endTime) <= now) return false;
      return true;
    });
}

function isStrictAdmin(userId) {
  return ADMIN_USER_IDS.includes(userId);
}

async function canUseXact(message) {
  if (isStrictAdmin(message.author.id)) return true;
  const member = message.member || (await message.guild.members.fetch(message.author.id).catch(() => null));
  if (!member) return false;
  return XACT_ALLOWED_ROLE_IDS.some((roleId) => member.roles.cache.has(roleId));
}

function parseLinkOrChannel(message, rawText, defaultGuildId) {
  const linkMatch = rawText.match(MSG_LINK_REGEX);
  const mentionedChannel = message.mentions.channels.first();
  if (!linkMatch && !mentionedChannel) return null;
  const cleanName = rawText.replace(MSG_LINK_REGEX, '').replace(/<#\d+>/g, '').replace(/\s+/g, ' ').trim();
  return {
    name: cleanName,
    guildId: linkMatch ? linkMatch[1] : defaultGuildId,
    channelId: linkMatch ? linkMatch[2] : mentionedChannel.id,
    messageId: linkMatch ? linkMatch[3] : null
  };
}

async function handleActivityCommand(message, options = {}) {
  if (!message.guild || message.author.bot) return false;
  const content = message.content.trim();
  const args = content.split(/\s+/);
  const cmd = args[0].toLowerCase();
  if (!['xact', 'xactev', 'xactga', 'xactxoa'].includes(cmd)) return false;

  const guildId = message.guild.id;
  const allData = loadAllData();
  const guildBucket = ensureGuildBucket(allData, guildId);

  if (cmd === 'xactev') {
    if (!isStrictAdmin(message.author.id)) {
      await message.reply('❌ Chỉ Admin mới có quyền dùng lệnh này.');
      return true;
    }
    const rawText = content.slice(args[0].length).trim();
    const parsed = parseLinkOrChannel(message, rawText, guildId);
    if (!parsed) {
      await message.reply('⚠️ Cú pháp chuẩn: `xactev <nội_dung> <đường_dẫn>`');
      return true;
    }
    if (!parsed.name) {
      await message.reply('⚠️ Bạn chưa nhập nội dung cho Event!');
      return true;
    }
    const eventData = { name: parsed.name, guildId: parsed.guildId, channelId: parsed.channelId, messageId: parsed.messageId, createdBy: message.author.id, createdAt: Date.now() };
    guildBucket.events.push(eventData);
    saveAllData(allData);
    const targetDisplay = eventData.messageId ? `https://discord.com/channels/${eventData.guildId}/${eventData.channelId}/${eventData.messageId}` : `<#${eventData.channelId}>`;
    await message.reply(`✅ Đã thêm Event **${parsed.name}** (${targetDisplay}) cho server này.`);
    return true;
  }

  if (cmd === 'xactga') {
    if (!isStrictAdmin(message.author.id)) {
      await message.reply('❌ Chỉ Admin mới có quyền dùng lệnh này.');
      return true;
    }
    const rawText = content.slice(args[0].length).trim();
    const parsed = parseLinkOrChannel(message, rawText, guildId);
    if (!parsed) {
      await message.reply('⚠️ Cú pháp chuẩn: `xactga <nội_dung> <đường_dẫn>`');
      return true;
    }
    if (!parsed.name) {
      await message.reply('⚠️ Bạn chưa nhập nội dung cho Giveaway!');
      return true;
    }
    const gaManualData = { name: parsed.name, guildId: parsed.guildId, channelId: parsed.channelId, messageId: parsed.messageId, createdBy: message.author.id, createdAt: Date.now() };
    guildBucket.manualGas.push(gaManualData);
    saveAllData(allData);
    const targetDisplay = gaManualData.messageId ? `https://discord.com/channels/${gaManualData.guildId}/${gaManualData.channelId}/${gaManualData.messageId}` : `<#${gaManualData.channelId}>`;
    await message.reply(`✅ Đã thêm Giveaway **${parsed.name}** (${targetDisplay}) cho server này.`);
    return true;
  }

  if (cmd === 'xactxoa') {
    if (!isStrictAdmin(message.author.id)) {
      await message.reply('❌ Chỉ Admin mới có quyền dùng lệnh này.');
      return true;
    }
    const targetName = content.slice(args[0].length).trim();
    if (!targetName) {
      await message.reply('⚠️ Nhập tên Event hoặc GA cần xóa. Ví dụ: `xactxoa Event Noel`');
      return true;
    }
    const evIndex = guildBucket.events.findIndex((ev) => ev.name.toLowerCase() === targetName.toLowerCase());
    if (evIndex !== -1) {
      const removed = guildBucket.events.splice(evIndex, 1)[0];
      saveAllData(allData);
      await message.reply(`🗑️ Đã xóa Event **${removed.name}** khỏi danh sách của server này.`);
      return true;
    }
    const gaIndex = guildBucket.manualGas.findIndex((ga) => ga.name.toLowerCase() === targetName.toLowerCase());
    if (gaIndex !== -1) {
      const removed = guildBucket.manualGas.splice(gaIndex, 1)[0];
      saveAllData(allData);
      await message.reply(`🗑️ Đã xóa Giveaway **${removed.name}** khỏi danh sách của server này.`);
      return true;
    }
    await message.reply(`❌ Không tìm thấy Event hay Giveaway nào có tên **"${targetName}"** trong server này.`);
    return true;
  }

  if (cmd === 'xact') {
    if (!(await canUseXact(message))) return true;
    const guildEvents = guildBucket.events;
    const manualGas = guildBucket.manualGas;
    const activeAutoGAs = getActiveGiveaways(guildId, options.giveaways);
    if (guildEvents.length === 0 && manualGas.length === 0 && activeAutoGAs.length === 0) {
      await message.reply('📭 Server này hiện chưa có Event hay Giveaway nào đang hoạt động.');
      return true;
    }
    const lines = [];
    if (guildEvents.length > 0) {
      lines.push('**Event**');
      for (const ev of guildEvents) {
        const jumpLink = ev.messageId ? `https://discord.com/channels/${ev.guildId || guildId}/${ev.channelId}/${ev.messageId}` : `<#${ev.channelId}>`;
        lines.push(`> • **${ev.name}** — ${jumpLink}`);
      }
    }
    if (guildEvents.length > 0 && (manualGas.length > 0 || activeAutoGAs.length > 0)) lines.push('');
    if (manualGas.length > 0 || activeAutoGAs.length > 0) {
      lines.push('**Giveaway**');
      for (const mga of manualGas) {
        const jumpLink = mga.messageId ? `https://discord.com/channels/${mga.guildId || guildId}/${mga.channelId}/${mga.messageId}` : `<#${mga.channelId}>`;
        lines.push(`> • **${mga.name}** — ${jumpLink}`);
      }
      for (const ga of activeAutoGAs) {
        const prize = ga.prize || ga.title || 'Giveaway';
        const chId = ga.channelId || ga.channel_id;
        const msgId = ga.messageId || ga.message_id || ga.id || ga._mapKey;
        const endTime = ga.endAt || ga.endTime || ga.endsAt || ga.expireAt;
        const locationText = chId && msgId ? `https://discord.com/channels/${ga.guildId || ga.guild_id || guildId}/${chId}/${msgId}` : (chId ? `<#${chId}>` : 'Không rõ kênh');
        const timeText = endTime ? `<t:${Math.floor(Number(endTime) / 1000)}:R>` : 'Đang diễn ra';
        lines.push(`> • **${prize}** — ${locationText} | Kết thúc: ${timeText}`);
      }
    }
    await message.channel.send(lines.join('\n'));
    return true;
  }
  return false;
}

module.exports = { handleActivityCommand, initActivityData };
