// Usage: node applypairs.js <target file> <pairs file> [--block "<start marker>" "<end marker>" <replacement file>]...
// Pairs file format (verbatim text, no escaping):
//   @@@ OLD
//   ...exact old text...
//   @@@ NEW
//   ...new text...
//   @@@ END
const fs = require("fs"), path = require("path");
const [target, pairsFile, ...rest] = process.argv.slice(2);
let s = fs.readFileSync(path.resolve(target), "utf8");
const txt = fs.readFileSync(path.resolve(pairsFile), "utf8").replace(/\r\n/g, "\n");
const re = /@@@ OLD\n([\s\S]*?)\n@@@ NEW\n([\s\S]*?)\n@@@ END/g;
let m, n = 0;
while ((m = re.exec(txt))) {
  const [, o, nw] = m; const count = s.split(o).length - 1;
  if (count !== 1) throw new Error(`pair ${n + 1}: expected exactly 1 match, found ${count}:\n${o.slice(0, 120)}`);
  s = s.replace(o, () => nw); n++;
}
for (let i = 0; i < rest.length; i += 4) {                 // --block start end file
  if (rest[i] !== "--block") continue;
  const [start, end, file] = [rest[i + 1], rest[i + 2], rest[i + 3]];
  const a = s.indexOf(start), b = s.indexOf(end);
  if (a < 0 || b < 0 || b < a) throw new Error("block markers not found: " + start.slice(0, 50) + " | " + end.slice(0, 50));
  s = s.slice(0, a) + fs.readFileSync(path.resolve(file), "utf8") + s.slice(b); n++;
}
fs.writeFileSync(path.resolve(target), s);
console.log(`applied ${n} edits to ${target}`);
