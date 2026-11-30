const fs = require('fs'); let s = fs.readFileSync('scrape.js', 'utf8');
const set = (id, slug) => { s = s.replace(new RegExp(id + ":\['[^']*'"), id + ":['" + slug + "'"); };
set('standup','sui'); set('ignoaps','nsap-ignoaps'); set('pmkvy','pmkvy-stt'); set('yasasvi','pm-yasasvipmsobcebcdnts');
set('ladki','mmlby'); set('subhadra','subhadra'); set('kanyautthan','cmkuy'); set('kanyasumangala','ksy');
fs.writeFileSync('scrape.js', s);
