const ALLOWED_GUILDS = [];
const normalizedGuilds = ALLOWED_GUILDS.map((id) => String(id).trim()).filter(Boolean);
function isGuildAllowed(guildId) {
  if (normalizedGuilds.length === 0) return true;
  if (!guildId) return false;
  return normalizedGuilds.includes(String(guildId));
}
module.exports = { ALLOWED_GUILDS, isGuildAllowed };
