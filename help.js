/* "How it helps you": one plain-language sentence per recommended scheme, adapted to the person's profile.
 * Deterministic (no AI needed). The scheme's own benefit amount is shown separately on the card. */
const HELP_KIND = {
  pmkisan: "farm_income", rythu: "farm_income", pmfby: "crop_ins", kcc: "farm_credit", pmmsy: "fisher",
  pmkmy: "pension_young", apy: "pension_young", pmsym: "pension_young", ignoaps: "pension_old", haryanaold: "pension_old", keralapension: "pension_old", igndps: "pension_dis",
  pmjjby: "life_ins", pmsby: "acc_ins", pmjdy: "bank", pmjay: "health", vayvandana: "health", pmmvy: "maternity",
  pmay: "housing", pmuy: "lpg", nfsa: "food", suryaghar: "solar", ssy: "girl_save", scss: "senior_save",
  mudra: "biz_loan", standup: "biz_loan", pmegp: "biz_subsidy", svanidhi: "vendor_loan", vishwakarma: "artisan", pmkvy: "skills",
  pmsc: "scholar", pmst: "scholar", yasasvi: "scholar", nmmss: "scholar", cssscholar: "scholar", divyangsch: "scholar_dis",
  kanyashree: "girl_edu", pudhumai: "girl_edu", kanyasumangala: "girl_child", kanyautthan: "girl_child",
  ladli: "women_cash", ladki: "women_cash", gruhalakshmi: "women_cash", kmut: "women_cash", mahtari: "women_cash", subhadra: "women_cash", maiyan: "women_cash", lakshmir: "women_cash",
  eshram: "worker_card", vayoshri: "aids", adip: "aids"
};

const HELP_TEXT = {
  farm_income: p => ["Steady income support lets you buy seeds, fertiliser and tools without borrowing at high interest.", "नियमित आय सहायता से आप ऊँचे ब्याज पर कर्ज़ लिए बिना बीज, खाद और औज़ार खरीद सकते हैं।"],
  crop_ins: p => ["Protects your income if floods, drought, pests or disease damage the crop, so one bad season does not push you into debt.", "बाढ़, सूखा, कीट या रोग से फसल खराब होने पर आपकी आय की रक्षा करता है, ताकि एक खराब मौसम आपको कर्ज़ में न धकेले।"],
  farm_credit: p => ["Gives cheap, timely crop loans (far below moneylender rates) so you can fund each season without high-interest debt.", "सस्ता और समय पर फसल ऋण देता है (साहूकार की दरों से काफ़ी कम), ताकि हर मौसम का खर्च ऊँचे ब्याज के बिना चल सके।"],
  fisher: p => ["Subsidies for boats, nets and cold storage help you catch and sell more, and lose less, raising your income.", "नाव, जाल और कोल्ड स्टोरेज पर सब्सिडी से आप ज़्यादा पकड़ और बेच सकते हैं, नुकसान घटता है और आय बढ़ती है।"],
  pension_young: p => p.age != null && p.age <= 40
    ? [`Small contributions now, at age ${p.age}, build a guaranteed monthly pension after 60, so old age does not depend on family support.`, `अभी ${p.age} वर्ष की उम्र में छोटे अंशदान से 60 के बाद गारंटीशुदा मासिक पेंशन बनती है, ताकि बुढ़ापा परिवार पर निर्भर न रहे।`]
    : ["Builds a guaranteed monthly pension for old age from small regular contributions.", "छोटे नियमित अंशदान से बुढ़ापे के लिए गारंटीशुदा मासिक पेंशन बनती है।"],
  pension_old: p => ["A regular monthly pension gives you a basic income in old age, helping with food and medicines.", "नियमित मासिक पेंशन बुढ़ापे में बुनियादी आय देती है, जिससे भोजन और दवाओं का खर्च निकलता है।"],
  pension_dis: p => ["A monthly pension gives you a basic, regular income to cover daily needs.", "मासिक पेंशन से रोज़मर्रा की ज़रूरतों के लिए बुनियादी, नियमित आय मिलती है।"],
  life_ins: p => ["Very low-cost life cover so your family is financially protected if something happens to you.", "बहुत कम लागत का जीवन बीमा, ताकि आपको कुछ होने पर परिवार आर्थिक रूप से सुरक्षित रहे।"],
  acc_ins: p => ["Extremely cheap accident insurance: if you are injured or disabled in an accident, you or your family receive a payout.", "बेहद सस्ता दुर्घटना बीमा: दुर्घटना में चोट या विकलांगता होने पर आपको या आपके परिवार को भुगतान मिलता है।"],
  bank: p => ["A zero-balance account is your doorway to banking: benefits arrive directly in it, with insurance and overdraft on top.", "ज़ीरो बैलेंस खाता बैंकिंग का दरवाज़ा है: योजनाओं का पैसा सीधे इसमें आता है, साथ में बीमा और ओवरड्राफ्ट भी।"],
  health: p => ["Pays for hospital treatment so a medical emergency does not wipe out your family's savings.", "अस्पताल के इलाज का खर्च उठाता है, ताकि बीमारी की आपात स्थिति परिवार की बचत न मिटा दे।"],
  maternity: p => ["Cash support during pregnancy and after birth helps with nutrition, rest from work and medical costs.", "गर्भावस्था और प्रसव के बाद नकद सहायता से पोषण, काम से आराम और चिकित्सा खर्च में मदद मिलती है।"],
  housing: p => ["Helps you build or buy a pucca home with subsidised finance, cutting what you pay in rent and interest.", "रियायती वित्त से पक्का घर बनाने या खरीदने में मदद करता है, जिससे किराये और ब्याज का खर्च घटता है।"],
  lpg: p => ["A free gas connection means clean cooking, less money and time spent on firewood, and better health for the family.", "मुफ़्त गैस कनेक्शन से साफ़ खाना पकता है, लकड़ी पर खर्च और समय बचता है और परिवार का स्वास्थ्य बेहतर होता है।"],
  food: p => ["Free monthly grain frees up your income for school fees, medicine and other needs.", "हर महीने मुफ़्त अनाज मिलने से आपकी आय स्कूल फ़ीस, दवा और अन्य ज़रूरतों के लिए बचती है।"],
  solar: p => ["Rooftop solar can bring your electricity bill close to zero, with a large subsidy on the cost.", "रूफटॉप सोलर से बिजली का बिल लगभग शून्य हो सकता है, और लागत पर बड़ी सब्सिडी मिलती है।"],
  girl_save: p => ["A high-interest, tax-free savings account builds a fund for a girl's education or marriage.", "ऊँचे ब्याज वाला कर-मुक्त बचत खाता बालिका की पढ़ाई या विवाह के लिए कोष बनाता है।"],
  senior_save: p => ["Safe, high-interest regular income for retirement, backed by the government.", "सरकार-समर्थित सुरक्षित, ऊँचे ब्याज वाली नियमित आय, सेवानिवृत्ति के लिए।"],
  biz_loan: p => ["Collateral-free or low-cost business credit helps you start or grow an enterprise without pledging property.", "बिना गारंटी या कम लागत का व्यावसायिक ऋण, संपत्ति गिरवी रखे बिना उद्यम शुरू करने या बढ़ाने में मदद करता है।"],
  biz_subsidy: p => ["A government subsidy on the project cost reduces the money you must raise, making a new enterprise easier to start.", "परियोजना लागत पर सरकारी सब्सिडी से आपको कम पैसा जुटाना पड़ता है, जिससे नया उद्यम शुरू करना आसान होता है।"],
  vendor_loan: p => ["Small working-capital loans without collateral keep your stall stocked and build your credit record.", "बिना गारंटी का छोटा कार्यशील पूंजी ऋण आपके ठेले/दुकान का माल बनाए रखता है और क्रेडिट इतिहास बनाता है।"],
  artisan: p => ["Free training, a toolkit allowance and cheap credit help you modernise your craft and earn more.", "मुफ़्त प्रशिक्षण, टूलकिट सहायता और सस्ता ऋण आपके शिल्प को आधुनिक बनाने और ज़्यादा कमाने में मदद करते हैं।"],
  skills: p => ["Free certified skill training improves your chances of a good job or self-employment.", "मुफ़्त प्रमाणित कौशल प्रशिक्षण से अच्छी नौकरी या स्वरोज़गार के आपके अवसर बढ़ते हैं।"],
  scholar: p => p.occ === "student"
    ? ["Pays tuition, fees and living costs so money does not stop you studying, and you borrow less for education.", "ट्यूशन, फ़ीस और रहने का खर्च उठाती है ताकि पैसा आपकी पढ़ाई न रोके और शिक्षा के लिए कम कर्ज़ लेना पड़े।"]
    : ["Pays tuition, fees and living costs for higher education.", "उच्च शिक्षा के लिए ट्यूशन, फ़ीस और रहने का खर्च उठाती है।"],
  scholar_dis: p => ["Covers fees and disability allowances so you can continue your education with fewer barriers.", "फ़ीस और दिव्यांगता भत्ते देती है, ताकि आप कम बाधाओं के साथ पढ़ाई जारी रख सकें।"],
  girl_edu: p => ["Cash support for girls' education keeps you in school or college and supports delaying early marriage.", "बालिकाओं की शिक्षा के लिए नकद सहायता पढ़ाई जारी रखने में मदद करती है और कम उम्र में विवाह टालने में सहायक है।"],
  girl_child: p => ["Stage-wise payments from birth through education build a fund for the girl child's future.", "जन्म से शिक्षा तक चरणबद्ध भुगतान बालिका के भविष्य के लिए कोष बनाते हैं।"],
  women_cash: p => ["A monthly cash transfer gives you an income of your own to spend on the family or save.", "मासिक नकद हस्तांतरण से आपके पास अपनी आय होती है, जिसे आप परिवार पर खर्च या बचत में लगा सकती हैं।"],
  worker_card: p => ["Registration gives accident insurance and makes it easy to receive future welfare benefits as an unorganised worker.", "पंजीकरण से दुर्घटना बीमा मिलता है और असंगठित मज़दूर के रूप में भविष्य के कल्याणकारी लाभ पाना आसान होता है।"],
  aids: p => ["Free walking aids, hearing aids, spectacles and similar devices improve everyday independence.", "मुफ़्त चलने के सहायक, श्रवण यंत्र, चश्मे जैसे उपकरण रोज़मर्रा की आत्मनिर्भरता बढ़ाते हैं।"]
};

/* helpFor(scheme, profile, lang) -> string.  en/hi are built in; other languages come from their pack (I18N.help). */
function helpFor(s, p, lg) {
  const k = HELP_KIND[s.id], f = k && HELP_TEXT[k];
  if (lg !== "en" && lg !== "hi" && typeof I18N !== "undefined") {
    const ageVariant = k === "pension_young" && p && p.age != null && p.age <= 40;          // that sentence mentions the person's age
    const studentVariant = k === "scholar" && p && p.occ === "student";                     // scholarship wording for students
    const t = k && I18N.help(lg, ageVariant ? "pension_young_age" : studentVariant ? "scholar_student" : k, p && p.age);
    if (t) return t;
  }
  if (!f) return lg === "hi" ? "यह योजना ऊपर बताया लाभ देती है।" : "This scheme provides the benefit described above.";
  return f(p || {})[lg === "hi" ? 1 : 0];
}
if (typeof module !== "undefined") module.exports = { HELP_KIND, HELP_TEXT, helpFor };
