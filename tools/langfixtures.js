// What a native speaker would actually type/say, per language, for tools/lange2e.js.
// Parse expectations use native words, native digits and spoken-number words.
module.exports = {
  mr: {
    nav: ["मुख्यपृष्ठ", "योजना", "इतिहास", "प्रोफाइल", "माहिती"],
    parse: {
      gender: [["पुरुष", "male"], ["मी पुरुष आहे", "male"], ["स्त्री", "female"], ["महिला", "female"], ["इतर", "other"]],
      cat: [["सर्वसाधारण", "general"], ["इतर मागास वर्ग", "obc"], ["ओबीसी", "obc"], ["अनुसूचित जाती", "sc"], ["अनुसूचित जमाती", "st"]],
      yesno: [["होय", true], ["नाही", false], ["नको", false]],
      age: [["२५", 25], ["पंचवीस", 25], ["तीस", 30], ["मी ३४ वर्षांचा आहे", 34]],
      income: [["१ लाख", 100000], ["दीड लाख", 150000], ["अडीच लाख", 250000], ["दोन लाख", 200000], ["पन्नास हजार", 50000], ["५०००० रुपये", 50000]],
      occ: [["शेतकरी", "farmer"], ["मी विद्यार्थी आहे", "student"], ["कामगार", "worker"], ["बेरोजगार", "unemployed"], ["निवृत्त", "retired"], ["गृहिणी", "homemaker"]],
      state: [["महाराष्ट्र", "MH"], ["कर्नाटक", "KA"], ["मध्य प्रदेश", "MP"], ["उत्तर प्रदेश", "UP"], ["तमिळनाडू", "TN"]]
    },
    answers: ["२५", "स्त्री", "कर्नाटक", "विद्यार्थी", "१ लाख", "इतर मागास वर्ग", "नाही"],
    summaryWord: "धन्यवाद", explainName: "पीएम किसान", voiceNoticeWord: "मराठी आवाज", refusalWord: "क्षमस्व",
    question: "पीएम किसानसाठी कोणती कागदपत्रे लागतात?", loginWord: "स्वागत आहे", profileWord: "वय", userName: "आशा", kaName: "कर्नाटक",
    whyText: "शिकवणी शुल्क भागवते."
  }
};
