// Loads KEY=value pairs from ./.env into process.env (no dependency). Real environment variables win over the file.
const fs = require("fs"), path = require("path");
(function load() {
  let text;
  try { text = fs.readFileSync(path.join(__dirname, ".env"), "utf8"); } catch (e) { return; }   // no .env is fine
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
})();

// Is a Claude key (Anthropic or OpenRouter) available?
module.exports = { hasKey: () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.OPENROUTER_API_KEY || process.env.SAHAYAK_AI === "1") };
