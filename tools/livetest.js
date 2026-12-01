// Live check of the Q&A assistant (needs ANTHROPIC_API_KEY or OPENROUTER_API_KEY in the environment).
const ai = require("../ai");
(async () => {
  console.log("model:", ai.model());
  const ctx = { profile: { age: 25, state: "Karnataka", occupation: "Student", annual_income_inr: 100000, category: "OBC" },
                eligible: ["PM Jan Dhan Yojana", "PM-YASASVI (OBC) Scholarship"],
                not_eligible: [{ scheme: "PM-KISAN Samman Nidhi", reasons: ["For farmer only; you are a student."] }] };
  for (const [q, lang] of [["What documents are needed for PM Kisan, and why am I not eligible?", "en"], ["अटल पेंशन योजना में कितनी उम्र तक जुड़ सकते हैं?", "hi"]]) {
    const t = Date.now();
    const r = await ai.ask({ question: q, lang, context: ctx });
    console.log("\nQ(" + lang + "):", q, "\n(" + ((Date.now() - t) / 1000).toFixed(1) + "s)\n" + r.answer);
    console.log("sources:", r.sources.map(s => `[${s.n}] ${s.title} / ${s.section}`).join(" | ") || "(none)");
  }
})().catch(e => { console.error("FAILED:", e.status || "", e.message); process.exit(1); });
