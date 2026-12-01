// Lists every scheme link, flags homepage-style (generic) ones, and shows the myScheme page if we have it.
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "schemes.js"), "utf8") + ";" + fs.readFileSync(path.join(__dirname, "..", "verified.js"), "utf8");
const { SCHEMES, VERIFIED } = new Function(src + ";return {SCHEMES,VERIFIED}")();
const generic = u => { const x = new URL(u); return (x.pathname === "/" || x.pathname === "") && !x.hash.replace("#", "").replace("/", "") && !x.search; };
let g = 0;
for (const s of SCHEMES) {
  const isG = generic(s.link); if (isG) g++;
  console.log((isG ? "GENERIC " : "specific").padEnd(9), s.id.padEnd(15), s.link.padEnd(58), VERIFIED[s.id] ? "myScheme:" + VERIFIED[s.id].src.split("/").pop() : "(no myScheme page)");
}
console.log("\n" + g + " of " + SCHEMES.length + " links are generic homepages");
