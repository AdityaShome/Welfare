// Node-side loader: registers every language pack in this folder so the server, Q&A and the agent know the available languages.
// (In the browser the packs are loaded with <script> tags in index.html.)
const fs = require("fs"), path = require("path");
require("../i18n");
for (const f of fs.readdirSync(__dirname).sort()) if (/^[a-z]{2,3}\.js$/.test(f)) require(path.join(__dirname, f));
