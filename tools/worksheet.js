const { spec } = require("./i18n_spec");
const sp = spec(), out = [];
const part = process.argv[2] || "all";
if (part === "ui" || part === "all") { out.push("## UI (" + sp.ui.length + ")"); sp.ui.forEach((s, i) => out.push((i + 1) + "\t" + s.replace(/\n/g, "\\n"))); }
if (part === "msg" || part === "all") { out.push("## MSG (" + sp.msgKeys.length + ")"); sp.msgKeys.forEach(k => out.push(k + "\t" + (sp.msgEn[k] || "(own text: see Hindi)"))); }
if (part === "names" || part === "all") {
  out.push("## STATES"); out.push(sp.states.map(s => s[0] + "=" + s[1]).join(" | "));
  out.push("## OCC"); out.push(sp.occ.map(s => s[0] + "=" + s[1]).join(" | "));
  out.push("## CATS"); out.push(sp.cats.map(s => s[0] + "=" + s[1]).join(" | "));
  out.push("## DOCS"); out.push(sp.docs.map(s => s[0] + "=" + s[1]).join(" | "));
}
if (part === "schemes" || part === "all") { out.push("## SCHEMES"); sp.schemes.forEach(s => { out.push(s.id + "\tNAME: " + s.name + "\tBENEFIT: " + s.benefit + (s.note ? "\tNOTE: " + s.note : "")); }); }
if (part === "closed" || part === "all") {
  out.push("## CLOSED"); sp.closed.forEach(c => out.push(c.id + "\tNAME: " + c.name + "\tOFFERED: " + c.offered + "\tCLOSED: " + c.closed + "\tWHY: " + c.why + (c.alsoSee ? "\tALSOSEE: " + c.alsoSee : "") + (c.note ? "\tNOTE: " + c.note : "")));
}
if (part === "help" || part === "all") { out.push("## HELP"); sp.helpKinds.forEach(k => out.push(k + "\t" + sp.helpEn[k])); }
console.log(out.join("\n"));
