// Offline tests: retrieval quality + the tool-use loop + the HTTP API (model stubbed; no key / network needed).
const assert = require("assert"), http = require("http");
const { search } = require("../rag");
const ai = require("../ai");

const A = require("@anthropic-ai/sdk");
console.log("sdk loads:", typeof (A.default || A));

// ---- 1. retrieval quality -------------------------------------------------
const cases = [
  ["PM Kisan exclusions income tax payers", "pmkisan", "Exclusions"],
  ["documents required street vendor loan SVANidhi", "svanidhi", null],
  ["Kanyashree annual scholarship age 13 to 18", "kanyashree", null],
  ["Atal Pension Yojana minimum age of joining", "apy", null],
  ["Haryana old age samman allowance income limit", "haryanaold", null],
  ["Mudra Shishu Kishore Tarun loan limit", "mudra", null],
];
let ok = 0;
for (const [q, id, sec] of cases) {
  const top = search(q, 3);
  const hit = top.some(h => h.id === id) && (!sec || top.some(h => h.id === id && h.section === sec));
  console.log((hit ? "PASS" : "FAIL"), "|", q, "->", top.map(h => h.id + "/" + h.section).join(", "));
  if (hit) ok++;
}
console.log(`retrieval: ${ok}/${cases.length}`);
assert(ok >= cases.length - 1, "retrieval quality too low");

// ---- 2. tool loop with a stub model ----------------------------------------
(async () => {
  const calls = [];
  ai.setClient({ messages: { create: async req => {
    calls.push(req);
    if (calls.length === 1) return { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "search_schemes", input: { query: "PM Kisan exclusions income tax", scheme_id: "pmkisan" } }] };
    const toolResult = req.messages.at(-1).content[0];
    assert.strictEqual(toolResult.type, "tool_result"); assert.strictEqual(toolResult.tool_use_id, "t1");
    assert(/\[S1\]/.test(toolResult.content), "tool result must carry [S1] label");
    return { stop_reason: "end_turn", content: [{ type: "text", text: "Income tax payers are excluded [S1, S2]. Also see [S9]." }] };   // S9 does not exist
  } } });

  const out = await ai.ask({ question: "Can an income tax payer get PM Kisan?", lang: "en", context: { profile: { age: 40 } } });
  assert.strictEqual(calls.length, 2);
  assert(calls[0].tools[0].input_schema.properties.scheme_id.description.includes("pmkisan"), "scheme ids listed"); assert(calls[0].tools[0].name === "search_schemes" && !calls[0].tool_choice, "no forced tool_choice");
  assert(!("temperature" in calls[0]) && !("thinking" in calls[0]), "no removed params");
  assert(calls[0].messages[0].content.includes("App context"), "context is passed");
  assert.deepStrictEqual(out.sources.map(s => s.n), [1, 2], "multi-cites [S1, S2] parsed; unknown S9 dropped");
  assert(out.sources[0].url.startsWith("https://www.myscheme.gov.in/"), "source url present");
  console.log("tool loop: PASS  | sources:", out.sources.map(s => s.title + " / " + s.section).join("; "));

  // refusal handling
  ai.setClient({ messages: { create: async () => ({ stop_reason: "refusal", content: [] }) } });
  const r = await ai.ask({ question: "x", lang: "hi", context: {} });
  assert(r.answer.length && r.sources.length === 0); console.log("refusal handling: PASS");

  // prompt-injection text inside a result is only returned as data (no tool for side effects exists)
  // ---- 3. HTTP API ---------------------------------------------------------
  process.env.SAHAYAK_AI = "1";
  ai.setClient({ messages: { create: async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "hello" }] }) } });
  const server = require("../serve.js").listen(0, "127.0.0.1");
  await new Promise(r => server.on("listening", r));
  const port = server.address().port;
  const call = (method, path, body) => new Promise(res => {
    const rq = http.request({ host: "127.0.0.1", port, path, method, headers: { "Content-Type": "application/json" } }, rs => { let d = ""; rs.on("data", c => d += c); rs.on("end", () => res({ s: rs.statusCode, b: d })); });
    if (body) rq.write(body); rq.end();
  });
  assert.strictEqual((await call("GET", "/api/health")).s, 200);
  assert.strictEqual((await call("POST", "/api/ask", "not json")).s, 400);
  assert.strictEqual((await call("POST", "/api/ask", JSON.stringify({ question: "   " }))).s, 400);
  assert.strictEqual((await call("POST", "/api/ask", "x".repeat(30000))).s, 413, "oversized body rejected");
  const good = await call("POST", "/api/ask", JSON.stringify({ question: "hi", lang: "en", context: {} }));
  assert.strictEqual(good.s, 200); assert.strictEqual(JSON.parse(good.b).answer, "hello");
  assert.strictEqual((await call("GET", "/rag.js")).s, 404, "server code is not served");
  assert.strictEqual((await call("GET", "/data/raw/pmkisan.json")).s, 404, "raw data is not served");
  for (const k of ["SAHAYAK_AI", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY"]) delete process.env[k];
  assert.strictEqual((await call("POST", "/api/ask", JSON.stringify({ question: "hi" }))).s, 503, "no key -> 503");
  console.log("http api: PASS");
  server.close();
})().catch(e => { console.error("FAIL:", e.message); process.exit(1); });
