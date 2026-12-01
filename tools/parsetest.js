const { chromium } = require("playwright-core");
const T = {
  gender: [
    ["male", "male"], ["Male.", "male"], ["Mail", "male"], ["mel", "male"], ["I am male", "male"], ["मेल", "male"], ["पुरुष", "male"], ["boy", "male"], ["man", "male"],
    ["female", "female"], ["Female.", "female"], ["fe male", "female"], ["femail", "female"], ["I am a woman", "female"], ["फीमेल", "female"], ["महिला", "female"], ["girl", "female"],
    ["other", "other"], ["others", "other"], ["अन्य", "other"], ["blah blah", null]
  ],
  cat: [
    ["obc", "obc"], ["O B C", "obc"], ["O.B.C.", "obc"], ["ओबीसी", "obc"], ["other backward class", "obc"],
    ["sc", "sc"], ["S C", "sc"], ["S.C.", "sc"], ["scheduled caste", "sc"], ["एससी", "sc"], ["st", "st"], ["S T", "st"], ["tribal", "st"],
    ["general", "general"], ["जनरल", "general"], ["सामान्य", "general"], ["ews", "general"], ["banana", null]
  ],
  yesno: [["yes", true], ["Yeah", true], ["haan", true], ["हाँ", true], ["no", false], ["No.", false], ["nahi", false], ["नहीं", false], ["I don't have", false], ["maybe", null]],
  age: [["34", 34], ["I am 25 years old", 25], ["twenty five", 25], ["thirty", 30], ["forty two", 42], ["पच्चीस", 25], ["३४", 34], ["sixty", 60], ["no idea", null]],
  income: [["2 lakh", 200000], ["2.5 lakh", 250000], ["1,50,000", 150000], ["150000", 150000], ["one lakh", 100000], ["two lakh", 200000], ["one point five lakh", 150000], ["fifty thousand", 50000],
    ["50k", 50000], ["डेढ़ लाख", 150000], ["२ लाख", 200000], ["none", 0], ["zero", 0], ["nothing", 0], ["no income", 0], ["abc", null]],
  occ: [
    ["farmer", "farmer"], ["I am a farmer", "farmer"], ["farmar", "farmer"], ["फार्मर", "farmer"], ["किसान", "farmer"], ["student", "student"], ["स्टूडेंट", "student"],
    ["unorganised worker", "worker"], ["daily wage labour", "worker"], ["self employed", "business"], ["business", "business"], ["salaried", "salaried"], ["job", "salaried"],
    ["job seeker", "unemployed"], ["unemployed", "unemployed"], ["artisan", "artisan"], ["street vendor", "vendor"], ["fisherman", "fisher"], ["homemaker", "homemaker"], ["housewife", "homemaker"], ["retired", "retired"], ["xyz", null]
  ],
  state: [["Karnataka", "KA"], ["I live in Maharashtra", "MH"], ["madhya pradesh", "MP"], ["Uttar Pradesh", "UP"], ["west bengal", "WB"], ["उत्तर प्रदेश", "UP"], ["Tamil Nadu", "TN"], ["Delhi", "DL"], ["narnia", null]]
};
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const p = await b.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file:///D:/Welfare/index.html"); await p.waitForTimeout(500);
  let bad = 0, total = 0;
  for (const [kind, rows] of Object.entries(T)) {
    for (const [input, want] of rows) {
      const got = await p.evaluate(([k, i]) => window.sahayak._parse[k](i), [kind, input]);
      total++;
      if (got !== want) { bad++; console.log("FAIL", kind.padEnd(7), JSON.stringify(input).padEnd(28), "got", JSON.stringify(got), "want", JSON.stringify(want)); }
    }
  }
  console.log(`${total - bad}/${total} parse cases pass`, errs.length ? errs : "");
  await b.close(); process.exit(bad ? 1 : 0);
})();
