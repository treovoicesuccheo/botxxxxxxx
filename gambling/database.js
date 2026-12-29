const axios = require('axios');

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_REPO = process.env.GITHUB_REPO || '';
const GITHUB_BRANCH = process.env.DATA_BRANCH || 'data';
const DATA_FILE = 'xu_data.json';

const STARTING_XU = 100000000000;
const DAILY_XU = 1000;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const MIN_BET = 1000;
const MAX_BET = 250000;

let xuData = {};
let fileSha = null;
let isDirty = false;
let isSyncing = false;
let syncTimer = null;

async function syncXuData() {
  if (!GITHUB_TOKEN || !GITHUB_REPO || !isDirty || isSyncing) return;
  isSyncing = true;
  try {
    const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${DATA_FILE}`;
    try {
      const check = await axios.get(`${url}?ref=${GITHUB_BRANCH}`, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}` } });
      fileSha = check.data.sha;
    } catch (e) { if (e.response && e.response.status === 404) fileSha = null; }
    const contentBase64 = Buffer.from(JSON.stringify(xuData, null, 2), 'utf8').toString('base64');
    const body = { message: 'Update xu_data.json', content: contentBase64, branch: GITHUB_BRANCH };
    if (fileSha) body.sha = fileSha;
    const putRes = await axios.put(url, body, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } });
    fileSha = putRes.data.content.sha;
    isDirty = false;
  } catch (err) {
    console.error('❌ [Gambling] Lỗi lưu xu_data.json:', err.response?.data?.message || err.message);
  } finally { isSyncing = false; }
}

async function initGamblingDB() {
  if (!GITHUB_TOKEN || !GITHUB_REPO) {
    console.warn('⚠️ [Gambling] Thiếu GITHUB_TOKEN hoặc GITHUB_REPO, dữ liệu xu chỉ lưu tạm trên RAM!');
    return;
  }
  try {
    const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${DATA_FILE}?ref=${GITHUB_BRANCH}`;
    const res = await axios.get(url, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } });
    fileSha = res.data.sha;
    xuData = JSON.parse(Buffer.from(res.data.content, 'base64').toString('utf8') || '{}');
    console.log(`✅ [Gambling] Đã tải dữ liệu xu (${Object.keys(xuData).length} người chơi) từ nhánh ${GITHUB_BRANCH}.`);
  } catch (err) {
    if (err.response && err.response.status === 404) { xuData = {}; isDirty = true; await syncXuData(); }
    else console.error('❌ [Gambling] Lỗi tải xu_data.json:', err.message);
  }
  if (!syncTimer) syncTimer = setInterval(syncXuData, 30000);
}

function getUser(userId) {
  if (!xuData[userId]) { xuData[userId] = { xu: STARTING_XU, lastDaily: 0 }; isDirty = true; }
  return xuData[userId];
}
function getXu(userId) { return getUser(userId).xu; }
function addXu(userId, delta) { const user = getUser(userId); user.xu = Math.max(0, user.xu + delta); isDirty = true; return user.xu; }
function parseXuInput(rawArg, allowNegative = false) {
  if (!rawArg) return null;
  const match = rawArg.trim().toLowerCase().match(/^(-)?(\d+(?:\.\d+)?)(k|m)?$/);
  if (!match) return null;
  const isNeg = Boolean(match[1]);
  if (isNeg && !allowNegative) return null;
  let mult = 1;
  if (match[3] === 'k') mult = 1000;
  else if (match[3] === 'm') mult = 1000000;
  const value = Math.floor(parseFloat(match[2]) * mult);
  if (!Number.isFinite(value)) return null;
  return isNeg ? -value : value;
}
function parseAndLockBet(message, betArg) {
  const bal = getXu(message.author.id);
  if (bal < MIN_BET) { message.reply(`❌ Bạn cần ít nhất **${MIN_BET.toLocaleString()}** xu (1k) để chơi! (Hiện có **${bal.toLocaleString()}** xu)`); return null; }
  if (!betArg) { message.reply('❌ Vui lòng nhập số xu muốn cược (từ **1k** đến **250k**, hoặc `all`).'); return null; }
  const amount = ['all', 'allin'].includes(betArg.toLowerCase()) ? Math.min(bal, MAX_BET) : parseXuInput(betArg, false);
  if (amount === null) { message.reply('❌ Số xu cược không hợp lệ (ví dụ: `1000`, `1k`, `50k`, hoặc `all`).'); return null; }
  if (amount < MIN_BET) { message.reply(`❌ Tiền cược tối thiểu là **${MIN_BET.toLocaleString()}** xu (1k).`); return null; }
  if (amount > MAX_BET) { message.reply(`❌ Tiền cược tối đa là **${MAX_BET.toLocaleString()}** xu (250k).`); return null; }
  if (amount > bal) { message.reply(`❌ Bạn không đủ xu! Số dư hiện tại: **${bal.toLocaleString()}** xu.`); return null; }
  addXu(message.author.id, -amount);
  return amount;
}

module.exports = { DAILY_XU, DAILY_COOLDOWN_MS, MIN_BET, MAX_BET, initGamblingDB, syncXuData, getUser, getXu, addXu, parseXuInput, parseAndLockBet };
