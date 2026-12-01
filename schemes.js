/* Scheme database + eligibility rules.
 * NOTE: thresholds are indicative summaries of public scheme guidelines.
 * Always verify on the official link before applying (rules change often).
 */

const STATES = [
  ["AP","Andhra Pradesh","आंध्र प्रदेश"],["AR","Arunachal Pradesh","अरुणाचल प्रदेश"],["AS","Assam","असम"],
  ["BR","Bihar","बिहार"],["CG","Chhattisgarh","छत्तीसगढ़"],["GA","Goa","गोवा"],["GJ","Gujarat","गुजरात"],
  ["HR","Haryana","हरियाणा"],["HP","Himachal Pradesh","हिमाचल प्रदेश"],["JH","Jharkhand","झारखंड"],
  ["KA","Karnataka","कर्नाटक"],["KL","Kerala","केरल"],["MP","Madhya Pradesh","मध्य प्रदेश"],
  ["MH","Maharashtra","महाराष्ट्र"],["MN","Manipur","मणिपुर"],["ML","Meghalaya","मेघालय"],
  ["MZ","Mizoram","मिज़ोरम"],["NL","Nagaland","नागालैंड"],["OD","Odisha","ओडिशा"],["PB","Punjab","पंजाब"],
  ["RJ","Rajasthan","राजस्थान"],["SK","Sikkim","सिक्किम"],["TN","Tamil Nadu","तमिलनाडु"],
  ["TS","Telangana","तेलंगाना"],["TR","Tripura","त्रिपुरा"],["UP","Uttar Pradesh","उत्तर प्रदेश"],
  ["UK","Uttarakhand","उत्तराखंड"],["WB","West Bengal","पश्चिम बंगाल"],["DL","Delhi","दिल्ली"],
  ["JK","Jammu and Kashmir","जम्मू और कश्मीर"],["LA","Ladakh","लद्दाख"],["CH","Chandigarh","चंडीगढ़"],
  ["PY","Puducherry","पुडुचेरी"],["AN","Andaman and Nicobar Islands","अंडमान और निकोबार"],
  ["DD","Dadra and Nagar Haveli and Daman and Diu","दादरा नगर हवेली और दमन दीव"],["LD","Lakshadweep","लक्षद्वीप"]
];

const OCC = {
  farmer:     { en:"Farmer",                 hi:"किसान",            kw:["farm","kisan","किसान","खेती","agricultur"] },
  student:    { en:"Student",                hi:"विद्यार्थी",        kw:["student","study","college","school","छात्र","विद्यार्थी","पढ़"] },
  worker:     { en:"Unorganised worker",     hi:"असंगठित मज़दूर",    kw:["worker","labour","labor","daily","mazdoor","मजदूर","मज़दूर","श्रमिक","कामगार","driver","construction"] },
  business:   { en:"Self-employed / Business",hi:"स्वरोज़गार / व्यापार",kw:["business","self","shop","entrepreneur","trader","व्यापार","दुकान","स्वरोज"] },
  salaried:   { en:"Salaried job",           hi:"नौकरीपेशा",         kw:["salar","job","employee","service","नौकरी","कर्मचारी"] },
  artisan:    { en:"Artisan / Craftsperson", hi:"कारीगर / शिल्पकार", kw:["artisan","craft","weaver","potter","carpenter","tailor","कारीगर","बुनकर","कुम्हार","बढ़ई","दर्जी","लोहार"] },
  vendor:     { en:"Street vendor",          hi:"रेहड़ी-पटरी विक्रेता",kw:["vendor","hawker","street","फेरी","रेहड़ी","पटरी","ठेला"] },
  fisher:     { en:"Fisher",                 hi:"मछुआरा",           kw:["fish","मछु","मत्स्य"] },
  homemaker:  { en:"Homemaker",              hi:"गृहिणी",           kw:["homemaker","housewife","home","गृहिणी","घर"] },
  unemployed: { en:"Unemployed / Job seeker",hi:"बेरोज़गार",         kw:["unemploy","jobless","seeker","बेरोज","बेरोज़"] },
  retired:    { en:"Retired / Senior",       hi:"सेवानिवृत्त / वरिष्ठ",kw:["retire","pension","senior","सेवानिवृत्त","रिटायर","बुज़ुर्ग","बुजुर्ग"] }
};

const CATS = {
  general: { en:"General", hi:"सामान्य", kw:["general","gen","सामान्य","जनरल","ews"] },
  obc:     { en:"OBC",     hi:"ओबीसी",   kw:["obc","backward","ओबीसी","पिछड़ा"] },
  sc:      { en:"SC",      hi:"अनुसूचित जाति (SC)", kw:["sc","scheduled caste","dalit","अनुसूचित जाति","एससी"] },
  st:      { en:"ST",      hi:"अनुसूचित जनजाति (ST)", kw:["st","tribal","scheduled tribe","adivasi","अनुसूचित जनजाति","एसटी","आदिवासी"] }
};

const DOCS = {
  aadhaar:  ["Aadhaar card","आधार कार्ड"],
  bank:     ["Bank passbook (Aadhaar-linked)","बैंक पासबुक (आधार से जुड़ी)"],
  income:   ["Income certificate","आय प्रमाण पत्र"],
  caste:    ["Caste certificate","जाति प्रमाण पत्र"],
  land:     ["Land ownership records","भूमि स्वामित्व के कागज़ात"],
  photo:    ["Passport-size photo","पासपोर्ट साइज़ फ़ोटो"],
  mobile:   ["Mobile number","मोबाइल नंबर"],
  age:      ["Age proof (birth certificate / school record)","आयु प्रमाण (जन्म प्रमाण पत्र / स्कूल रिकॉर्ड)"],
  domicile: ["Domicile / residence certificate","निवास प्रमाण पत्र"],
  udid:     ["Disability certificate / UDID card","दिव्यांगता प्रमाण पत्र / UDID कार्ड"],
  marks:    ["Previous year marksheet","पिछली कक्षा की अंकतालिका"],
  school:   ["Admission proof / bonafide certificate","प्रवेश प्रमाण / बोनाफ़ाइड प्रमाण पत्र"],
  business: ["Business / trade proof","व्यवसाय / ट्रेड का प्रमाण"],
  ration:   ["Ration card","राशन कार्ड"],
  vendor:   ["Certificate of Vending / ULB letter","विक्रय प्रमाण पत्र / नगर निकाय पत्र"],
  trade:    ["Proof of trade / skill","कौशल / व्यवसाय का प्रमाण"],
  project:  ["Project report","परियोजना रिपोर्ट"],
  fish:     ["Fisher ID / licence","मछुआरा पहचान पत्र / लाइसेंस"],
  marriage: ["Marriage certificate (if married)","विवाह प्रमाण पत्र (यदि विवाहित)"],
  birthgirl:["Girl child's birth certificate","बालिका का जन्म प्रमाण पत्र"],
  pregnancy:["Pregnancy / MCP card","गर्भावस्था / एमसीपी कार्ड"],
  house:    ["Property / house ownership proof","संपत्ति / मकान स्वामित्व प्रमाण"],
  elec:     ["Latest electricity bill","बिजली का नवीनतम बिल"]
};

/* Build scheme.
 * crit: age:[min,max]  inc:maxAnnualIncome  gender:'female'  occ:[keys]  cat:[keys]
 *       state:'XX'     dis:true             custom:(p)=>null | {en,hi}  (failure)  */
function S(id, en, hi, benEn, benHi, link, docs, crit, level) {
  return { id, name:{en,hi}, benefit:{en:benEn,hi:benHi}, link, docs, crit: crit||{}, level: level||"central" };
}
const ST = (code, ...a) => { const s = S(...a); s.level = "state"; s.crit.state = code; return s; };

const SCHEMES = [
  // ---------- Farmers ----------
  S("pmkisan","PM-KISAN Samman Nidhi","पीएम-किसान सम्मान निधि","₹6,000 per year in 3 instalments, directly to your bank account","₹6,000 प्रति वर्ष, 3 किस्तों में सीधे बैंक खाते में","https://pmkisan.gov.in/registrationformnew.aspx",["aadhaar","bank","land","mobile"],{occ:["farmer"],note:{en:"Excluded: income-tax payers, serving/retired government employees, pensioners drawing ₹10,000+/month, constitutional post-holders and institutional landholders.",hi:"अपवाद: आयकर दाता, सरकारी कर्मचारी/पेंशनर (₹10,000+ मासिक), संवैधानिक पदधारी और संस्थागत भूमिधारक।"}}),
  S("pmfby","PM Fasal Bima Yojana","पीएम फसल बीमा योजना","Crop insurance against loss from natural calamities, pests and disease","प्राकृतिक आपदा, कीट व रोग से फसल नुकसान पर बीमा","https://pmfby.gov.in/farmerRegistrationForm",["aadhaar","bank","land"],{occ:["farmer"]}),
  S("kcc","Kisan Credit Card (KCC)","किसान क्रेडिट कार्ड (KCC)","Low-interest crop loans (about 4% effective with prompt repayment)","कम ब्याज पर फसल ऋण (समय पर चुकाने पर लगभग 4%)","https://sbi.co.in/web/agri-rural/agriculture-banking/crop-loan/kisan-credit-card",["aadhaar","land","photo","bank"],{occ:["farmer","fisher"]}),
  S("pmkmy","PM Kisan Maandhan Yojana","पीएम किसान मानधन योजना","₹3,000 monthly pension after age 60","60 वर्ष के बाद ₹3,000 मासिक पेंशन","https://pmkmy.gov.in/scheme/pmkmy",["aadhaar","bank","land","mobile"],{occ:["farmer"],age:[18,40],note:{en:"Only small/marginal farmers with up to 2 hectares of cultivable land in their name.",hi:"केवल छोटे/सीमांत किसान जिनके नाम 2 हेक्टेयर तक कृषि भूमि हो।"}}),
  S("pmmsy","PM Matsya Sampada Yojana","पीएम मत्स्य संपदा योजना","Subsidy (up to 40–60%) for fishing boats, nets, fish farming and cold chains","नाव, जाल, मछली पालन आदि पर 40–60% तक सब्सिडी","https://pmmsy.dof.gov.in",["aadhaar","bank","fish","photo"],{occ:["fisher"]}),

  // ---------- Workers / pension / insurance ----------
  S("eshram","e-Shram Card","ई-श्रम कार्ड","₹2 lakh accident insurance + access to social security schemes","₹2 लाख दुर्घटना बीमा + सामाजिक सुरक्षा योजनाओं का लाभ","https://eshram.gov.in",["aadhaar","bank","mobile"],{occ:["worker","vendor","artisan","fisher"],age:[16,59]}),
  S("pmsym","PM Shram Yogi Maandhan","पीएम श्रम योगी मानधन","₹3,000 monthly pension after age 60","60 वर्ष के बाद ₹3,000 मासिक पेंशन","https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa",["aadhaar","bank","mobile"],{occ:["worker","vendor","artisan"],age:[18,40],inc:180000}),
  S("apy","Atal Pension Yojana","अटल पेंशन योजना","Guaranteed monthly pension of ₹1,000–5,000 after age 60","60 वर्ष के बाद ₹1,000–5,000 की गारंटीशुदा मासिक पेंशन","https://www.npscra.nsdl.co.in/scheme-details.php",["aadhaar","bank","mobile"],{age:[18,40]}),
  S("pmjjby","PM Jeevan Jyoti Bima Yojana","पीएम जीवन ज्योति बीमा योजना","₹2 lakh life cover for ₹436/year","₹436 प्रति वर्ष में ₹2 लाख का जीवन बीमा","https://jansuraksha.gov.in/Files/PMJJBY/English/ApplicationForm.pdf",["aadhaar","bank"],{age:[18,50]}),
  S("pmsby","PM Suraksha Bima Yojana","पीएम सुरक्षा बीमा योजना","₹2 lakh accident cover for ₹20/year","₹20 प्रति वर्ष में ₹2 लाख का दुर्घटना बीमा","https://jansuraksha.gov.in/Forms-PMSBY.aspx",["aadhaar","bank"],{age:[18,70]}),
  S("pmjdy","PM Jan Dhan Yojana","पीएम जन धन योजना","Zero-balance bank account, RuPay card, ₹2 lakh accident cover, overdraft","जीरो बैलेंस खाता, रुपे कार्ड, ₹2 लाख दुर्घटना बीमा, ओवरड्राफ्ट","https://pmjdy.gov.in/files/E-Documents/PMJDY_BROCHURE_ENG.pdf",["aadhaar","photo","mobile"],{age:[10,120]}),

  // ---------- Health ----------
  S("pmjay","Ayushman Bharat PM-JAY","आयुष्मान भारत पीएम-जय","Free treatment up to ₹5 lakh per family per year at empanelled hospitals","सूचीबद्ध अस्पतालों में प्रति परिवार प्रति वर्ष ₹5 लाख तक मुफ़्त इलाज","https://nha.gov.in/PM-JAY",["aadhaar","ration","mobile"],{inc:180000}),
  S("vayvandana","Ayushman Vay Vandana","आयुष्मान वय वंदना","Free health cover up to ₹5 lakh for all citizens aged 70+, regardless of income","70+ आयु के सभी नागरिकों को आय की परवाह किए बिना ₹5 लाख तक मुफ़्त स्वास्थ्य कवर","https://nha.gov.in/img/resources/English_FAQs_related_to_the_benefits_for_senior_citizens.pdf",["aadhaar","mobile"],{age:[70,120]}),
  S("pmmvy","PM Matru Vandana Yojana","पीएम मातृ वंदना योजना","Cash incentive in instalments for the first living child (first instalment ₹3,000 on pregnancy registration)","पहले जीवित बच्चे पर किस्तों में नकद प्रोत्साहन (गर्भावस्था पंजीकरण पर पहली किस्त ₹3,000)","https://pmmvy.wcd.gov.in/Account/Citizenlogin",["aadhaar","bank","pregnancy","mobile"],{gender:"female",age:[19,55],occ:["homemaker","worker","farmer","unemployed","artisan","vendor","business"],note:{en:"Applies to the first live birth only; apply within 270 days of childbirth.",hi:"केवल पहले जीवित प्रसव पर; प्रसव के 270 दिनों के भीतर आवेदन करें।"}}),

  // ---------- Housing / energy / food ----------
  S("pmay","PM Awas Yojana (Urban/Gramin)","पीएम आवास योजना (शहरी/ग्रामीण)","Interest subsidy or financial help to build/buy a pucca house","पक्का मकान बनाने/खरीदने के लिए ब्याज सब्सिडी या आर्थिक सहायता","https://pmaymis.gov.in",["aadhaar","income","bank","house"],{inc:1800000,note:{en:"No family member may own a pucca house anywhere in India, and the family must not have used an earlier government housing scheme. Income groups: EWS up to ₹3L, LIG ₹3–6L, MIG-1 ₹6–12L, MIG-2 ₹12–18L.",hi:"परिवार के किसी सदस्य के पास देश में कहीं पक्का मकान नहीं होना चाहिए और पहले किसी सरकारी आवास योजना का लाभ न लिया हो। आय वर्ग: EWS ₹3 लाख तक, LIG ₹3–6 लाख, MIG-1 ₹6–12 लाख, MIG-2 ₹12–18 लाख।"}}),
  S("pmuy","PM Ujjwala Yojana","पीएम उज्ज्वला योजना","Free LPG connection with first refill and stove support","पहले रिफ़िल व चूल्हे सहित मुफ़्त एलपीजी कनेक्शन","https://mopng.gov.in/en/marketing/pmuy",["aadhaar","ration","bank","photo"],{gender:"female",age:[18,120],note:{en:"Household must have no existing LPG connection and be 'poor' (SECC-2011 list, SC/ST, PMAY/AAY beneficiary, forest dweller, MBC, tea-garden tribe, river-island resident, or a 14-point declaration).",hi:"परिवार में पहले से एलपीजी कनेक्शन नहीं होना चाहिए और परिवार 'गरीब' श्रेणी का हो (SECC-2011 सूची, SC/ST, PMAY/AAY लाभार्थी, वनवासी, MBC, चाय बागान जनजाति, नदी द्वीप निवासी, या 14-बिंदु घोषणा)।"}}),
  S("nfsa","Free ration (NFSA / PMGKAY)","मुफ़्त राशन (NFSA / पीएमजीकेएवाई)","5 kg free foodgrain per person per month","प्रति व्यक्ति प्रति माह 5 किलो मुफ़्त अनाज","https://dfpd.gov.in/pradhan-mantri-garib-kalyan-anna-yojana/en",["aadhaar","ration","income"],{inc:150000}),
  S("suryaghar","PM Surya Ghar Muft Bijli","पीएम सूर्य घर मुफ़्त बिजली","Subsidy up to ₹78,000 for rooftop solar + up to 300 free units/month","रूफटॉप सोलर पर ₹78,000 तक सब्सिडी + 300 यूनिट मुफ़्त बिजली","https://pmsuryaghar.gov.in/consumerRegistration",["aadhaar","elec","bank","house"],{custom:p=>p.occ==="homemaker"||p.age>=18?null:{k:"adult_fail",en:"You must be an adult household owner",hi:"आपको वयस्क मकान मालिक होना चाहिए"}}),

  // ---------- Girls / women ----------
  S("ssy","Sukanya Samriddhi Yojana","सुकन्या समृद्धि योजना","High-interest savings (~8%) account for a girl child, tax-free","बालिका के लिए उच्च ब्याज (~8%) वाला कर-मुक्त बचत खाता","https://www.indiapost.gov.in/banking-services/savings",["birthgirl","aadhaar","photo"],{gender:"female",age:[0,10]}),
  S("standup","Stand-Up India","स्टैंड-अप इंडिया","Bank loan of ₹10 lakh – ₹1 crore for a new enterprise","नए उद्यम के लिए ₹10 लाख – ₹1 करोड़ का बैंक ऋण","https://www.standupmitra.in",["aadhaar","caste","business","project","bank"],{age:[18,120],occ:["business","unemployed","artisan","vendor"],custom:p=>(p.gender==="female"||p.cat==="sc"||p.cat==="st")?null:{k:"standup_fail",en:"Reserved for women, SC or ST entrepreneurs",hi:"केवल महिला, SC या ST उद्यमियों के लिए"}}),

  // ---------- Entrepreneurs / skills ----------
  S("mudra","PM Mudra Yojana","पीएम मुद्रा योजना","Collateral-free business loans up to ₹20 lakh (Shishu/Kishor/Tarun)","बिना गारंटी ₹20 लाख तक का व्यावसायिक ऋण (शिशु/किशोर/तरुण)","https://www.mudra.org.in/Default/DownloadFile/MudraLoan-SalientFeatures-English.pdf",["aadhaar","business","photo","bank"],{age:[18,120],occ:["business","artisan","vendor","unemployed","fisher","farmer"]}),
  S("pmegp","PMEGP (Employment Generation)","पीएमईजीपी (रोज़गार सृजन)","Subsidy of 15–35% on projects up to ₹50 lakh (manufacturing/service)","₹50 लाख तक की परियोजना पर 15–35% सब्सिडी","https://www.kviconline.gov.in/pmegpeportal/pmegphome/index.jsp",["aadhaar","project","caste","photo","bank"],{age:[18,120],occ:["business","unemployed","artisan","worker","vendor"]}),
  S("svanidhi","PM SVANidhi","पीएम स्वनिधि","Collateral-free working-capital loan of up to ₹10,000 at 7% interest subsidy; larger loans on timely repayment","बिना गारंटी ₹10,000 तक का कार्यशील पूंजी ऋण (7% ब्याज सब्सिडी); समय पर चुकाने पर बड़ा ऋण","https://pmsvanidhi.mohua.gov.in",["aadhaar","vendor","bank","mobile"],{occ:["vendor"]}),
  S("vishwakarma","PM Vishwakarma","पीएम विश्वकर्मा","Free skill training, ₹15,000 toolkit, loans at 5% interest","मुफ़्त प्रशिक्षण, ₹15,000 टूलकिट, 5% ब्याज पर ऋण","https://pmvishwakarma.gov.in/Registration",["aadhaar","trade","bank","mobile"],{occ:["artisan"],age:[18,120],note:{en:"Must work in one of the 18 listed traditional trades and not have taken a PMEGP / SVANidhi / Mudra-type loan in the past 5 years.",hi:"18 सूचीबद्ध पारंपरिक व्यवसायों में से एक में कार्यरत हों और पिछले 5 वर्षों में PMEGP / स्वनिधि / मुद्रा जैसा ऋण न लिया हो।"}}),
  S("pmkvy","PM Kaushal Vikas Yojana (Skill India)","पीएम कौशल विकास योजना (स्किल इंडिया)","Free short-term skill training with certificate","प्रमाणपत्र सहित मुफ़्त अल्पकालिक कौशल प्रशिक्षण","https://www.skillindiadigital.gov.in",["aadhaar","bank","photo","school"],{age:[15,45],occ:["unemployed","student","worker","homemaker"]}),

  // ---------- Scholarships ----------
  S("pmsc","Post-Matric Scholarship for SC","अनुसूचित जाति हेतु पोस्ट-मैट्रिक छात्रवृत्ति","Tuition fee + maintenance allowance for post-10th studies","कक्षा 10 के बाद की पढ़ाई हेतु फ़ीस व भरण-पोषण भत्ता","https://socialjustice.gov.in/schemes/25",["aadhaar","caste","income","marks","school","bank"],{occ:["student"],cat:["sc"],inc:250000}),
  S("pmst","Post-Matric Scholarship for ST","अनुसूचित जनजाति हेतु पोस्ट-मैट्रिक छात्रवृत्ति","Fees + maintenance allowance for post-10th studies","कक्षा 10 के बाद की पढ़ाई हेतु फ़ीस व भरण-पोषण भत्ता","https://tribal.nic.in/Scholarship.aspx",["aadhaar","caste","income","marks","school","bank"],{occ:["student"],cat:["st"],inc:250000}),
  S("yasasvi","PM YASASVI (OBC) Scholarship","पीएम यशस्वी (ओबीसी) छात्रवृत्ति","Scholarship for OBC/EBC/DNT students from class 9 onwards","कक्षा 9 से आगे पढ़ने वाले OBC/EBC/DNT विद्यार्थियों हेतु छात्रवृत्ति","https://socialjustice.gov.in/public/ckeditor/upload/65661651839791.pdf",["aadhaar","caste","income","marks","school","bank"],{occ:["student"],cat:["obc"],inc:250000}),
  S("nmmss","National Means-cum-Merit Scholarship","राष्ट्रीय साधन-सह-मेधा छात्रवृत्ति","₹12,000 per year for class 9–12 students","कक्षा 9–12 के विद्यार्थियों को ₹12,000 प्रति वर्ष","https://scholarships.gov.in/public/schemeGuidelines/NMMSSGuidelines.pdf",["aadhaar","income","marks","school","bank"],{occ:["student"],age:[12,19],inc:350000,note:{en:"Class IX entry; needs 55% marks in Class VII (50% for SC/ST), a state selection test, and study in a government / aided / local-body school.",hi:"कक्षा IX में प्रवेश; कक्षा VII में 55% अंक (SC/ST के लिए 50%), राज्य चयन परीक्षा और सरकारी/सहायता प्राप्त/स्थानीय निकाय स्कूल में पढ़ाई आवश्यक।"}}),
  S("cssscholar","Central Sector Scholarship (College/University)","केंद्रीय क्षेत्र छात्रवृत्ति (कॉलेज/विश्वविद्यालय)","₹12,000–20,000 per year for meritorious college students","मेधावी कॉलेज विद्यार्थियों को ₹12,000–20,000 प्रति वर्ष","https://scholarships.gov.in/public/schemeGuidelines/CSSS_GUIDLINES_07022024_updated.pdf",["aadhaar","income","marks","school","bank"],{occ:["student"],age:[17,30],inc:450000,note:{en:"Needs a score above the 80th percentile in Class 12 and a regular degree course at a recognised institution.",hi:"कक्षा 12 में 80वें पर्सेंटाइल से ऊपर अंक और मान्यता प्राप्त संस्थान में नियमित डिग्री कोर्स आवश्यक।"}}),
  S("divyangsch","Scholarship for Students with Disabilities","दिव्यांग विद्यार्थियों हेतु छात्रवृत्ति","Scholarship, fee and allowances for students with 40%+ disability","40%+ दिव्यांगता वाले विद्यार्थियों हेतु छात्रवृत्ति, फ़ीस व भत्ते","https://scholarships.gov.in/public/schemeGuidelines/DEPDGuidelines_1.pdf",["aadhaar","udid","income","school","bank"],{occ:["student"],dis:true,inc:250000}),

  // ---------- Seniors / disability ----------
  S("ignoaps","Indira Gandhi National Old Age Pension (NSAP)","इंदिरा गांधी राष्ट्रीय वृद्धावस्था पेंशन (NSAP)","Monthly pension for BPL senior citizens: ₹200 (up to age 79), ₹500 (80+), plus state top-up","BPL वरिष्ठ नागरिकों को मासिक पेंशन: ₹200 (79 वर्ष तक), ₹500 (80+), साथ में राज्य अंशदान","https://nsap.nic.in/Guidelines/nsap_guidelines_oct2014.pdf",["aadhaar","age","ration","income","bank","photo"],{age:[60,120],inc:100000,note:{en:"Applicant must be living Below Poverty Line (BPL).",hi:"आवेदक गरीबी रेखा से नीचे (BPL) होना चाहिए।"}}),
  S("scss","Senior Citizens Savings Scheme","वरिष्ठ नागरिक बचत योजना","Safe savings with ~8.2% interest, up to ₹30 lakh","लगभग 8.2% ब्याज वाली सुरक्षित बचत, ₹30 लाख तक","https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=168",["aadhaar","age","photo","bank"],{age:[60,120]}),
  S("vayoshri","Rashtriya Vayoshri Yojana","राष्ट्रीय वयोश्री योजना","Free aids & assistive devices (walkers, hearing aids, spectacles) for BPL seniors","BPL वरिष्ठों को मुफ़्त सहायक उपकरण (वॉकर, श्रवण यंत्र, चश्मा)","https://alimco.in/WriteReadData/UserFiles/file/Rashtriya%20Vayoshri%20Yojana.pdf",["aadhaar","age","income","photo"],{age:[60,120],inc:100000}),
  S("igndps","Indira Gandhi National Disability Pension (NSAP)","इंदिरा गांधी राष्ट्रीय दिव्यांग पेंशन (NSAP)","Monthly pension for BPL persons with severe disability: ₹300 (age 18–79), ₹500 (80+)","गंभीर दिव्यांगता वाले BPL व्यक्तियों को मासिक पेंशन: ₹300 (18–79 वर्ष), ₹500 (80+)","https://nsap.nic.in/Guidelines/nsap_guidelines_oct2014.pdf",["aadhaar","udid","ration","bank","photo"],{dis:true,age:[18,120],inc:100000,note:{en:"Disability must be above 80%, and the applicant must be Below Poverty Line (BPL).",hi:"दिव्यांगता 80% से अधिक होनी चाहिए और आवेदक गरीबी रेखा से नीचे (BPL) हो।"}}),
  S("adip","ADIP Scheme (Aids for Disabled)","एडीआईपी योजना (दिव्यांगों हेतु सहायक उपकरण)","Assistive devices worth up to ₹10,000 (wheelchairs, hearing aids, prosthetics): free if monthly income ≤ ₹15,000, 50% subsidy up to ₹20,000","₹10,000 तक के सहायक उपकरण (व्हीलचेयर, श्रवण यंत्र, कृत्रिम अंग): मासिक आय ₹15,000 तक हो तो मुफ़्त, ₹20,000 तक हो तो 50% सब्सिडी","https://alimco.in/content/36_1_Schemes.aspx",["aadhaar","udid","income","photo"],{dis:true,inc:240000}),

  // ---------- State schemes ----------
  ST("MP","ladli","Ladli Behna Yojana (Madhya Pradesh)","लाड़ली बहना योजना (मध्य प्रदेश)","Monthly cash support of ₹1,500 to eligible women, in their own Aadhaar-linked bank account","पात्र महिलाओं को उनके अपने आधार-लिंक्ड बैंक खाते में ₹1,500 मासिक सहायता","https://cmladlibahna.mp.gov.in/home.aspx",["aadhaar","bank","domicile","income"],{gender:"female",age:[21,59],inc:250000,note:{en:"Must be married (including widowed, divorced or abandoned). Not eligible if any family member pays income tax or is a regular government employee.",hi:"विवाहित (विधवा, तलाकशुदा या परित्यक्ता सहित) होना आवश्यक। परिवार में कोई आयकर दाता या नियमित सरकारी कर्मचारी हो तो पात्र नहीं।"}}),
  ST("MH","ladki","Mukhyamantri Majhi Ladki Bahin (Maharashtra)","मुख्यमंत्री माझी लाडकी बहीण (महाराष्ट्र)","₹1,500 per month for eligible women","पात्र महिलाओं को ₹1,500 प्रति माह","https://ladakibahin.maharashtra.gov.in",["aadhaar","bank","domicile","income","photo"],{gender:"female",age:[21,65],inc:250000,note:{en:"Must have an Aadhaar-linked bank account; married, widowed, divorced, abandoned, or one unmarried woman per family.",hi:"आधार-लिंक्ड बैंक खाता आवश्यक; विवाहित, विधवा, तलाकशुदा, परित्यक्ता, या परिवार की एक अविवाहित महिला।"}}),
  ST("KA","gruhalakshmi","Gruha Lakshmi (Karnataka)","गृह लक्ष्मी (कर्नाटक)","₹2,000 per month to the woman head of family, via direct bank transfer","परिवार की महिला मुखिया को ₹2,000 प्रति माह, सीधे बैंक खाते में","https://sevasindhugs.karnataka.gov.in",["aadhaar","ration","bank"],{gender:"female",age:[18,120],note:{en:"She must be listed as head of the family on a BPL or APL ration card.",hi:"राशन कार्ड (BPL/APL) में उनका नाम परिवार की मुखिया के रूप में दर्ज होना चाहिए।"}}),
  ST("TN","kmut","Kalaignar Magalir Urimai Thogai (Tamil Nadu)","कलैग्नार मगलिर उरिमै थोगई (तमिलनाडु)","₹1,000 per month for women heads of family","परिवार की महिला मुखिया को ₹1,000 प्रति माह","https://kmut.tn.gov.in/about-kmut.html",["aadhaar","ration","bank"],{gender:"female",age:[21,120],inc:250000}),
  ST("TN","pudhumai","Pudhumai Penn (Tamil Nadu)","पुदुमै पेन (तमिलनाडु)","₹1,000 per month to girl students in higher education","उच्च शिक्षा में पढ़ रही छात्राओं को ₹1,000 प्रति माह","https://www.tnsocialwelfare.tn.gov.in/en/specilisationswoman-welfare/pudhumai-penn",["aadhaar","school","bank"],{gender:"female",occ:["student"],age:[17,26]}),
  ST("TS","rythu","Rythu Bharosa (Telangana)","रायथु भरोसा (तेलंगाना)","Per-acre investment support for farmers and farm labour","किसानों व खेत मज़दूरों को प्रति एकड़ निवेश सहायता","https://suryapet.telangana.gov.in/scheme/rythu-bharosa/",["aadhaar","land","bank"],{occ:["farmer"]}),
  ST("WB","kanyashree","Kanyashree Prakalpa (West Bengal)","कन्याश्री प्रकल्प (पश्चिम बंगाल)","₹1,000 annual scholarship (ages 13–18) + one-time grant at 18–19 for unmarried girl students","अविवाहित छात्राओं को ₹1,000 वार्षिक छात्रवृत्ति (13–18 वर्ष) + 18–19 वर्ष पर एकमुश्त अनुदान","https://www.wbkanyashree.gov.in/kp_4.0/kp_objectives.php",["aadhaar","age","school","income","bank"],{gender:"female",age:[13,19],occ:["student"],inc:120000,note:{en:"Must be unmarried and regularly attending an educational institution.",hi:"अविवाहित हों और नियमित रूप से शैक्षणिक संस्थान में पढ़ रही हों।"}}),
  ST("WB","lakshmir","Lakshmir Bhandar (West Bengal)","लक्ष्मीर भंडार (पश्चिम बंगाल)","₹1,200 per month for SC/ST women, ₹1,000 per month for others","SC/ST महिलाओं को ₹1,200 प्रति माह, अन्य को ₹1,000 प्रति माह","https://www.myscheme.gov.in/schemes/lbs-wb",["aadhaar","bank","ration"],{gender:"female",age:[25,60],note:{en:"Household must be enrolled in Swasthya Sathi; she must not be a permanent/retired government employee.",hi:"परिवार स्वास्थ्य साथी योजना में नामांकित हो; वे स्थायी/सेवानिवृत्त सरकारी कर्मचारी न हों।"}}),
  ST("CG","mahtari","Mahtari Vandan Yojana (Chhattisgarh)","महतारी वंदन योजना (छत्तीसगढ़)","₹1,000 per month for married women","विवाहित महिलाओं को ₹1,000 प्रति माह","https://www.mahtarivandan.cgstate.gov.in",["aadhaar","bank","marriage","domicile"],{gender:"female",age:[21,120],note:{en:"Must be married (widowed, divorced and abandoned women also qualify).",hi:"विवाहित होना आवश्यक (विधवा, तलाकशुदा और परित्यक्ता महिलाएँ भी पात्र)।"}}),
  ST("OD","subhadra","Subhadra Yojana (Odisha)","सुभद्रा योजना (ओडिशा)","₹50,000 over 5 years (₹10,000 a year) plus a SUBHADRA debit card","5 वर्षों में ₹50,000 (₹10,000 प्रति वर्ष) और सुभद्रा डेबिट कार्ड","https://subhadra.odisha.gov.in",["aadhaar","bank","domicile"],{gender:"female",age:[21,59],note:{en:"Needs an NFSA / State Food Security card, or family income up to ₹2.5 lakh if she has none.",hi:"NFSA / राज्य खाद्य सुरक्षा कार्ड आवश्यक; कार्ड न होने पर परिवार की आय ₹2.5 लाख तक हो।"}}),
  ST("UP","kanyasumangala","Mukhyamantri Kanya Sumangala (Uttar Pradesh)","मुख्यमंत्री कन्या सुमंगला (उत्तर प्रदेश)","Up to ₹25,000 in stages for girls from birth to graduation","बालिकाओं को जन्म से स्नातक तक चरणों में ₹25,000 तक","https://mksy.up.gov.in/women_welfare/index.php",["aadhaar","birthgirl","income","bank"],{gender:"female",age:[0,21],inc:300000}),
  ST("BR","kanyautthan","Chief Minister Kanya Utthan Yojana (Bihar)","मुख्यमंत्री कन्या उत्थान योजना (बिहार)","₹2,000 for a registered girl child (₹1,000 for a second girl aged 1–2), paid to the parent/guardian","पंजीकृत बालिका के लिए ₹2,000 (1–2 वर्ष की दूसरी बालिका के लिए ₹1,000), माता-पिता/अभिभावक को","https://state.bihar.gov.in/cache/39/Chhatra%20Yojna/Mukyamantri%20Kanya%20Uthan%20Yojna/Mukyamantri%20Kanya%20Utthan%20Yojna.pdf",["aadhaar","birthgirl","bank","domicile"],{gender:"female",age:[0,2],note:{en:"For girls born after the scheme notification; only two girls per family; birth must be registered.",hi:"योजना अधिसूचना के बाद जन्मी बालिकाओं के लिए; परिवार में केवल दो बालिकाएँ; जन्म पंजीकृत होना आवश्यक।"}}),
  ST("JH","maiyan","Maiyan Samman Yojana (Jharkhand)","मईयां सम्मान योजना (झारखंड)","₹2,500 per month for women","महिलाओं को ₹2,500 प्रति माह","https://mmmsy.jharkhand.gov.in",["aadhaar","bank","domicile"],{gender:"female",age:[18,50]}),
  ST("HR","haryanaold","Old Age Samman Allowance (Haryana)","वृद्धावस्था सम्मान भत्ता (हरियाणा)","₹3,000 monthly pension for seniors","वरिष्ठ नागरिकों को ₹3,000 मासिक पेंशन","https://pension.socialjusticehry.gov.in/",["aadhaar","age","income","bank"],{age:[60,120],inc:300000}),
  ST("KL","keralapension","Kerala Social Security Pension","केरल सामाजिक सुरक्षा पेंशन","Monthly welfare pension for seniors from low-income families","कम आय वाले परिवारों के वरिष्ठों हेतु मासिक कल्याण पेंशन","https://welfarepension.lsgkerala.gov.in/fAQsEng.aspx?pentypeid=1",["aadhaar","age","income","bank"],{age:[60,120],inc:100000})
];
