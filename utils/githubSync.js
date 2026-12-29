const fs = require('fs');
const path = require('path');

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_REPO = process.env.GITHUB_REPO;
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';

const syncQueues = new Map();
const debounceTimers = new Map();
const shaCache = new Map();

async function pullFromGitHub(repoFilePath, localFilePath) {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return null;
  try {
    const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${repoFilePath}?ref=${GITHUB_BRANCH}`;
    const headers = { 'Authorization': `token ${GITHUB_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'User-Agent': 'DiscordBot-GitHubSync' };
    const res = await fetch(url, { headers });
    if (res.ok) {
      const json = await res.json();
      if (json.sha) shaCache.set(repoFilePath, json.sha);
      const content = Buffer.from(json.content, 'base64').toString('utf8');
      const dir = path.dirname(localFilePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(localFilePath, content, 'utf8');
      console.log(`📥 [GitHub Sync] Đã tải thành công ${repoFilePath} về Railway!`);
      return JSON.parse(content);
    }
  } catch (err) { console.error(`❌ [GitHub Sync] Lỗi tải ${repoFilePath}:`, err.message); }
  return null;
}

async function _uploadToGitHub(data, repoFilePath) {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return;
  try {
    const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${repoFilePath}`;
    const headers = { 'Authorization': `token ${GITHUB_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot-GitHubSync' };
    let sha = shaCache.get(repoFilePath) || null;
    if (!sha) {
      try {
        const getRes = await fetch(`${url}?ref=${GITHUB_BRANCH}`, { headers });
        if (getRes.ok) { const getJson = await getRes.json(); sha = getJson.sha; shaCache.set(repoFilePath, sha); }
      } catch (e) {}
    }
    const content = Buffer.from(typeof data === 'string' ? data : JSON.stringify(data, null, 2), 'utf8').toString('base64');
    const body = { message: `Auto-sync ${repoFilePath} từ Bot (${new Date().toLocaleString('vi-VN')})`, content, branch: GITHUB_BRANCH };
    if (sha) body.sha = sha;
    let putRes = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
    if (putRes.status === 409 || putRes.status === 422) {
      const getRes = await fetch(`${url}?ref=${GITHUB_BRANCH}`, { headers });
      if (getRes.ok) {
        const getJson = await getRes.json();
        body.sha = getJson.sha; shaCache.set(repoFilePath, getJson.sha);
        putRes = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
      }
    }
    if (putRes.ok) {
      const putJson = await putRes.json();
      if (putJson.content && putJson.content.sha) shaCache.set(repoFilePath, putJson.content.sha);
      console.log(`✅ [GitHub Sync] Đã đồng bộ ${repoFilePath} lên GitHub!`);
    } else console.error(`❌ [GitHub Sync] Lỗi PUT ${repoFilePath}: HTTP ${putRes.status}`);
  } catch (err) { console.error(`❌ [GitHub Sync] Lỗi đồng bộ ${repoFilePath}:`, err.message); }
}

function syncToGitHub(dataOrLocalPath, repoFilePath, delayMs = 1500) {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return;
  let payload = dataOrLocalPath;
  if (typeof dataOrLocalPath === 'string' && fs.existsSync(dataOrLocalPath)) {
    try { payload = fs.readFileSync(dataOrLocalPath, 'utf8'); } catch (e) {}
  }
  if (debounceTimers.has(repoFilePath)) clearTimeout(debounceTimers.get(repoFilePath));
  const timer = setTimeout(() => {
    debounceTimers.delete(repoFilePath);
    const nextPromise = (syncQueues.get(repoFilePath) || Promise.resolve()).then(() => _uploadToGitHub(payload, repoFilePath)).catch(() => {});
    syncQueues.set(repoFilePath, nextPromise);
  }, delayMs);
  debounceTimers.set(repoFilePath, timer);
}

module.exports = { syncToGitHub, pullFromGitHub };
