/* Schemes that WERE open but are closed now. Each has the same kind of criteria as the live schemes, so the app can show
 * the ones that matched THIS user's profile. Every entry cites a source; facts verified 2026-12-01.
 * crit: same keys as schemes.js (age, inc, gender, occ, cat, state, dis, note). alt: live scheme ids that can be used instead. */
const CLOSED = [
  {
    id: "mssc",
    name: { en: "Mahila Samman Savings Certificate", hi: "महिला सम्मान बचत प्रमाणपत्र" },
    offered: { en: "Fixed 7.5% interest (compounded quarterly) savings certificate for women and girls, with partial withdrawal.", hi: "महिलाओं व बालिकाओं के लिए 7.5% निश्चित ब्याज (त्रैमासिक चक्रवृद्धि) का बचत प्रमाणपत्र, आंशिक निकासी सहित।" },
    closed: { en: "Closed 31 March 2025", hi: "31 मार्च 2025 को बंद" },
    why: { en: "It was a two-year scheme: accounts could only be opened on or before 31 March 2025.", hi: "यह दो वर्षीय योजना थी: खाते केवल 31 मार्च 2025 तक खोले जा सकते थे।" },
    crit: { gender: "female" },
    alt: ["ssy", "scss"],
    source: { name: "myScheme", url: "https://www.myscheme.gov.in/schemes/mssc" }
  },
  {
    id: "abry",
    name: { en: "Atmanirbhar Bharat Rozgar Yojana (ABRY)", hi: "आत्मनिर्भर भारत रोज़गार योजना (ABRY)" },
    offered: { en: "The government paid the EPF contributions of new employees earning under ₹15,000 a month (for up to 2 years) to encourage hiring.", hi: "₹15,000 प्रति माह से कम कमाने वाले नए कर्मचारियों का EPF अंशदान सरकार देती थी (अधिकतम 2 वर्ष), ताकि भर्ती बढ़े।" },
    closed: { en: "Closed 31 March 2024 (registrations ended 31 March 2022)", hi: "31 मार्च 2024 को बंद (पंजीकरण 31 मार्च 2022 को समाप्त)" },
    why: { en: "New registrations stopped on 31 March 2022 and the scheme period ended on 31 March 2024 (Rajya Sabha answer, 2024).", hi: "नए पंजीकरण 31 मार्च 2022 को बंद हुए और योजना की अवधि 31 मार्च 2024 को समाप्त हुई (राज्यसभा उत्तर, 2024)।" },
    crit: { occ: ["salaried", "unemployed"], inc: 180000 },
    alsoSee: { title: { en: "A newer scheme: PM Viksit Bharat Rozgar Yojana pays first-time EPFO-registered employees up to ₹15,000 for jobs from 1 Aug 2025 to 31 Jul 2027.", hi: "नई योजना: पीएम विकसित भारत रोज़गार योजना में पहली बार EPFO में पंजीकृत कर्मचारियों को 1 अगस्त 2025 से 31 जुलाई 2027 तक की नौकरियों पर ₹15,000 तक मिलते हैं।" }, url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2156794" },
    source: { name: "Dept. of Employment (DGE)", url: "https://dge.gov.in/abry" }
  },
  {
    id: "eclgs",
    name: { en: "Emergency Credit Line Guarantee Scheme (ECLGS 1.0–4.0)", hi: "आपातकालीन ऋण सुविधा गारंटी योजना (ECLGS 1.0–4.0)" },
    offered: { en: "Collateral-free emergency loans for small businesses hit by COVID, with the government guaranteeing the lender.", hi: "कोविड से प्रभावित छोटे व्यवसायों के लिए बिना गारंटी आपातकालीन ऋण, जिसमें सरकार ऋणदाता को गारंटी देती थी।" },
    closed: { en: "Closed 31 March 2023 (last disbursement 30 June 2023)", hi: "31 मार्च 2023 को बंद (अंतिम वितरण 30 जून 2023)" },
    why: { en: "The original phases 1.0–4.0 ran only until 31 March 2023.", hi: "मूल चरण 1.0–4.0 केवल 31 मार्च 2023 तक चले।" },
    crit: { occ: ["business"] },
    alsoSee: { title: { en: "A separate ECLGS 5.0 is operating until 31 March 2027 (or until the guarantee limit is used up). Check its terms.", hi: "अलग से ECLGS 5.0 31 मार्च 2027 तक (या गारंटी सीमा पूरी होने तक) चालू है। इसकी शर्तें देखें।" }, url: "https://www.pib.gov.in/PressNoteDetails.aspx?NoteId=159855&ModuleId=3&reg=3&lang=1" },
    source: { name: "Dept. of Financial Services", url: "https://financialservices.gov.in/eclgs" }
  },
  {
    id: "manf",
    name: { en: "Maulana Azad National Fellowship (MANF)", hi: "मौलाना आज़ाद राष्ट्रीय फ़ेलोशिप (MANF)" },
    offered: { en: "Monthly fellowship (up to ₹25,000) for MPhil/PhD students from notified minority communities.", hi: "अधिसूचित अल्पसंख्यक समुदायों के एमफिल/पीएचडी विद्यार्थियों के लिए मासिक फ़ेलोशिप (₹25,000 तक)।" },
    closed: { en: "Discontinued from FY 2022-23", hi: "वित्त वर्ष 2022-23 से बंद" },
    why: { en: "The government said it overlaps with fellowships of other ministries (SC/OBC and ST fellowships) and has no proposal to restore it (Rajya Sabha reply, 8 Feb 2023).", hi: "सरकार ने कहा कि यह अन्य मंत्रालयों की फ़ेलोशिप (SC/OBC, ST) से मेल खाती है और इसे बहाल करने का प्रस्ताव नहीं है (राज्यसभा उत्तर, 8 फ़रवरी 2023)।" },
    crit: { occ: ["student"], age: [21, 120], note: { en: "Only for students from notified minority communities (the app does not ask about this).", hi: "केवल अधिसूचित अल्पसंख्यक समुदायों के विद्यार्थियों के लिए (ऐप यह नहीं पूछता)।" } },
    source: { name: "Rajya Sabha (official record)", url: "https://rsdebate.nic.in/bitstream/123456789/740140/1/PQ_259_08022023_U714_p213_p214.pdf" }
  },
  {
    id: "minority",
    name: { en: "Minority Affairs scholarships (Pre-Matric / Post-Matric / Merit-cum-Means)", hi: "अल्पसंख्यक कार्य मंत्रालय की छात्रवृत्तियाँ (प्री-मैट्रिक / पोस्ट-मैट्रिक / मेरिट-कम-मीन्स)" },
    offered: { en: "Central scholarships for students from notified minority communities.", hi: "अधिसूचित अल्पसंख्यक समुदायों के विद्यार्थियों के लिए केंद्रीय छात्रवृत्तियाँ।" },
    closed: { en: "Not approved beyond 2021-22", hi: "2021-22 के बाद स्वीकृत नहीं" },
    why: { en: "A Lok Sabha answer (Dec 2025) says these scholarship schemes were not approved for implementation beyond 2021-22; fresh applications have been unavailable for about four years.", hi: "लोकसभा उत्तर (दिसंबर 2025) के अनुसार ये छात्रवृत्ति योजनाएँ 2021-22 के बाद लागू करने के लिए स्वीकृत नहीं हुईं; लगभग चार वर्षों से नए आवेदन उपलब्ध नहीं।" },
    crit: { occ: ["student"], note: { en: "Only for students from notified minority communities (the app does not ask about this).", hi: "केवल अधिसूचित अल्पसंख्यक समुदायों के विद्यार्थियों के लिए (ऐप यह नहीं पूछता)।" } },
    alt: ["pmsc", "pmst", "yasasvi", "nmmss", "cssscholar", "divyangsch"],
    source: { name: "Lok Sabha (official record)", url: "https://eparlib.sansad.in/bitstream/123456789/3019088/1/AU1662_E60DrS.pdf" }
  },
  {
    id: "pmgkay",
    name: { en: "PMGKAY – COVID-era extra free grain", hi: "पीएमजीकेएवाई – कोविड काल का अतिरिक्त मुफ़्त अनाज" },
    offered: { en: "Extra free foodgrain for ration-card families, on top of the normal subsidised NFSA quota, during COVID.", hi: "कोविड के दौरान राशन कार्ड परिवारों को सामान्य रियायती NFSA कोटे के ऊपर अतिरिक्त मुफ़्त अनाज।" },
    closed: { en: "COVID-era phases ended 31 Dec 2022", hi: "कोविड काल के चरण 31 दिसंबर 2022 को समाप्त" },
    why: { en: "Phase VII ended on 31 Dec 2022. Free grain for NFSA ration-card holders continues (from 1 Jan 2023, extended for five years from 1 Jan 2024).", hi: "चरण VII 31 दिसंबर 2022 को समाप्त हुआ। NFSA राशन कार्ड धारकों को मुफ़्त अनाज जारी है (1 जनवरी 2023 से, 1 जनवरी 2024 से पाँच वर्ष के लिए बढ़ाया)।" },
    crit: { inc: 150000 },
    alt: ["nfsa"],
    source: { name: "PIB", url: "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2086345&reg=3&lang=1" }
  }
];
if (typeof module !== "undefined") module.exports = { CLOSED };
