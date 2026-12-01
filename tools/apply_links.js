// Applies tools/linkmap.json to schemes.js: replaces each scheme's link (first https URL on its definition line).
const fs = require("fs"), path = require("path");
const map = JSON.parse(fs.readFileSync(path.join(__dirname, "linkmap.json"), "utf8"));
map.nmmss = "https://scholarships.gov.in/public/schemeGuidelines/NMMSSGuidelines.pdf";            // dsel PDF 404s
map.lakshmir = "https://www.myscheme.gov.in/schemes/lbs-wb";                                      // official guideline page 404s
fs.writeFileSync(path.join(__dirname, "linkmap.json"), JSON.stringify(map, null, 2) + "\n");

const file = path.join(__dirname, "..", "schemes.js");
const lines = fs.readFileSync(file, "utf8").split("\n");
let changed = 0; const missing = [];
for (const [id, url] of Object.entries(map)) {
  const i = lines.findIndex(l => new RegExp(`^\\s*(S|ST)\\((?:"[A-Z]{2}",)?"${id}",`).test(l));
  if (i < 0) { missing.push(id); continue; }
  const before = lines[i];
  lines[i] = before.replace(/"https?:\/\/[^"]*"/, () => JSON.stringify(url));
  if (lines[i] !== before) changed++;
}
fs.writeFileSync(file, lines.join("\n"));
console.log("updated", changed, "links; ids not found:", missing.join(",") || "none");
