// Vibe server: wallet sign-in, hourly holder snapshot, AI credits, chat proxy.
import express from "express";
import pg from "pg";
import nacl from "tweetnacl";
import bs58 from "bs58";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const env = process.env;
const num = (k, d) => (env[k] !== undefined && env[k] !== "" ? Number(env[k]) : d);

const C = {
  port: num("PORT", 3000),
  mint: (env.MINT_ADDRESS || "").trim(),
  rpc: env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
  intervalMin: Math.max(1, num("PAYOUT_EVERY_MINUTES", 10)),          // how often holders get paid
  dripPct: num("DRIP_PERCENT", num("DRIP_PERCENT_PER_HOUR", 10)) / 100, // share of what is left in the fee pool released at each payout
  dailyCapUsd: num("DAILY_CAP_USD", 20),         // hard stop for all chat spending per day
  minHold: num("MIN_HOLD", 500000),
  exclude: new Set((env.EXCLUDE_WALLETS || "").split(",").map(s => s.trim()).filter(Boolean)),
  excludeTop: Math.max(0, num("EXCLUDE_TOP", 1)), // never pay the N biggest wallets (pump.fun bonding curve / liquidity pool)
  testBalances: Object.fromEntries((env.TEST_BALANCES || "").split(",").map(s => s.trim()).filter(Boolean)
    .map(p => { const [w, b] = p.split(":"); return [w.trim(), Number(b)]; })),
  openrouterKey: env.OPENROUTER_API_KEY || "",
  siteUrl: env.SITE_URL || "",
  disabled: new Set((env.DISABLE_MODELS || "").split(",").map(s => s.trim()).filter(Boolean)),
  imageReserveUsd: num("IMAGE_RESERVE_USD", 0.2),
  maxOut: num("MAX_OUTPUT_TOKENS", 2000),
  adminKey: env.ADMIN_KEY || "",
};
const CREDIT_USD = 0.001; // 1 credit = $0.001 of API cost
const eligible = b => b >= C.minHold;
const TOKEN_PROGRAMS = ["TokenkegQfeZyiNwAJbNbGqPFXCWuBvf9AXxF5ZYjU", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
const SYSTEM = "You are a helpful assistant inside Vibe, a chat app for $VIBE token holders. Be direct and clear. Use Markdown for structure and code. Never give financial advice or price predictions about any token.";

// Model slots. For each, the newest matching model in the OpenRouter catalog is used, so the list stays current by itself.
// Force a specific one with an env var, e.g. MODEL_CLAUDE=anthropic/claude-sonnet-5.5 ; hide one with DISABLE_MODELS=llama,mistral
const SLOTS = [
  { key: "gpt", name: "ChatGPT", brand: "OpenAI", tasks: ["write", "code", "reason"], desc: "The all-rounder most people know", match: /^openai\/gpt-\d/, not: /(mini|nano|pro|cyber|audio|image|realtime|oss|codex|search|transcribe|turbo|instruct|chat-latest)/ },
  { key: "claude", name: "Claude Sonnet", brand: "Anthropic", tasks: ["write", "code"], desc: "Best for writing and everyday coding", match: /^anthropic\/claude-sonnet/ },
  { key: "claude-opus", name: "Claude Opus", brand: "Anthropic", tasks: ["code", "reason"], desc: "Deepest thinking for the hardest problems", match: /^anthropic\/claude-opus/ },
  { key: "gemini", name: "Gemini", brand: "Google", tasks: ["research", "reason"], desc: "Huge memory, great with long documents", match: /^google\/gemini-\d/, not: /(flash|lite|image|banana|embed|tts|omni|exp|live)/ },
  { key: "grok", name: "Grok", brand: "xAI", tasks: ["research", "write"], desc: "Current events, sharp and less filtered", match: /^x-ai\/grok-\d/, not: /(mini|fast|code|vision|image)/ },
  { key: "sonar", name: "Perplexity", brand: "Perplexity", tasks: ["research"], desc: "Searches the web and cites its sources", match: /^perplexity\/sonar(-pro)?$/ },
  { key: "deepseek", name: "DeepSeek", brand: "DeepSeek", tasks: ["code", "reason", "fast"], desc: "Strong reasoning at a tiny price", match: /^deepseek\/deepseek-(v\d|chat|r\d)/, not: /(distill|prover|ocr)/ },
  { key: "kimi", name: "Kimi", brand: "Moonshot", tasks: ["code", "reason"], desc: "Long, agent-style coding tasks", match: /^moonshotai\/kimi/ },
  { key: "qwen", name: "Qwen", brand: "Alibaba", tasks: ["code"], desc: "Top open model for code and maths", match: /^qwen\/qwen[\d.]*-max/ },
  { key: "gemini-flash", name: "Gemini Flash", brand: "Google", tasks: ["fast"], desc: "Instant answers for quick questions", match: /^google\/gemini.*flash/, not: /(image|lite|tts|omni|live)/ },
  { key: "llama", name: "Llama", brand: "Meta", tasks: ["fast"], desc: "Open-source, fast and light", match: /^meta-llama\/llama-\d/, not: /(guard|vision)/ },
  { key: "mistral", name: "Mistral Large", brand: "Mistral", tasks: ["write"], desc: "Natural in many languages", match: /^mistralai\/mistral-large/ },
  { key: "image", name: "Nano Banana", brand: "Google", tasks: ["image"], desc: "Creates and edits images from text", match: /^google\/gemini.*(image|banana)/, image: true },
];
const OR_BASE = env.OPENROUTER_BASE || "https://openrouter.ai/api/v1";
let MODELS = {}; // key -> { ...slot, id, pIn, pOut } (prices in USD per token)
async function loadModels() {
  const r = await fetch(`${OR_BASE}/models`);
  const list = (await r.json()).data || [];
  const next = {};
  for (const s of SLOTS) {
    if (C.disabled.has(s.key)) continue;
    const forced = env["MODEL_" + s.key.toUpperCase().replace(/-/g, "_")];
    const cands = list.filter(m => forced ? m.id === forced
      : !m.id.includes(":") && s.match.test(m.id) && !(s.not && s.not.test(m.id))
        && (!!s.image === (m.architecture?.output_modalities || []).includes("image")));
    const m = cands.sort((a, b) => (b.created || 0) - (a.created || 0))[0];
    if (!m) { console.warn(`model slot "${s.key}": nothing found, hidden`); continue; }
    next[s.key] = { ...s, id: m.id, label: String(m.name || "").replace(/^[^:]+:\s*/, ""), time: m.created || 0, pIn: Number(m.pricing?.prompt || 0), pOut: Number(m.pricing?.completion || 0) };
  }
  if (Object.keys(next).length) MODELS = next;
  console.log("models:", Object.values(MODELS).map(m => `${m.key}=${m.id}`).join(", "));
}
const level = m => { const x = (m.pIn + 3 * m.pOut) * 1e6; return x < 2 ? 1 : x < 15 ? 2 : x < 60 ? 3 : 4; };

if (!env.DATABASE_URL) { console.error("DATABASE_URL is missing"); process.exit(1); }
const db = new pg.Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.PGSSL === "1" ? { rejectUnauthorized: false } : false,
});

await db.query(`
create table if not exists holders(
  wallet text primary key, balance double precision not null default 0,
  credits double precision not null default 0, rate double precision not null default 0, share double precision not null default 0,
  updated_at timestamptz not null default now());
create table if not exists nonces(wallet text primary key, message text not null, created_at timestamptz not null default now());
create table if not exists sessions(token text primary key, wallet text not null, expires_at timestamptz not null);
create table if not exists usage(id serial primary key, wallet text not null, model text not null,
  cost_usd double precision not null, at timestamptz not null default now());
create table if not exists meta(k text primary key, v text not null);
alter table holders add column if not exists share double precision not null default 0;
`);

const getMeta = async k => (await db.query("select v from meta where k=$1", [k])).rows[0]?.v;
const setMeta = (k, v) => db.query("insert into meta(k,v) values($1,$2) on conflict(k) do update set v=excluded.v", [k, String(v)]);

// ---------- Solana ----------
async function rpc(method, params) {
  const r = await fetch(C.rpc, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(`RPC ${method}: ${j.error.message}`);
  return j.result;
}

// All holders of the mint: owner -> total balance (both token programs)
async function fetchAllHolders() {
  const out = new Map();
  if (C.mint) {
    for (const program of TOKEN_PROGRAMS) {
      const res = await rpc("getProgramAccounts", [program, {
        encoding: "jsonParsed", filters: [{ memcmp: { offset: 0, bytes: C.mint } }] }]);
      for (const a of res || []) {
        const info = a.account?.data?.parsed?.info;
        if (!info || info.mint !== C.mint) continue;
        out.set(info.owner, (out.get(info.owner) || 0) + (info.tokenAmount?.uiAmount || 0));
      }
    }
  }
  for (const [w, b] of Object.entries(C.testBalances)) out.set(w, b);
  return out;
}

// One wallet's live balance, for display
const balCache = new Map();
async function liveBalance(wallet) {
  if (wallet in C.testBalances) return C.testBalances[wallet];
  if (!C.mint) return 0;
  const c = balCache.get(wallet);
  if (c && Date.now() - c.t < 60e3) return c.b;
  const res = await rpc("getTokenAccountsByOwner", [wallet, { mint: C.mint }, { encoding: "jsonParsed" }]);
  const b = (res?.value || []).reduce((s, a) => s + (a.account.data.parsed.info.tokenAmount.uiAmount || 0), 0);
  balCache.set(wallet, { b, t: Date.now() });
  return b;
}

// ---------- Hourly drip ----------
// Fee pool: the dollars you add with /api/admin/fund. Every PAYOUT_EVERY_MINUTES, DRIP_PERCENT of what is left
// is split between holders strictly by balance (2% of eligible tokens = 2% of the drip).
// A wallet counts the smaller of its balance at the start and the end of the hour,
// so buying right before a snapshot and selling right after earns nothing.
const getPool = async () => Number(await getMeta("pool_usd") || 0);
let snapshotRunning = false;
let autoExcluded = new Set();
async function snapshot() {
  if (snapshotRunning) return { skipped: true };
  snapshotRunning = true;
  try {
    const now = await fetchAllHolders();
    // the biggest wallets are the bonding curve / liquidity pool, not people
    const top = C.mint ? [...now].sort((a, b) => b[1] - a[1]).slice(0, C.excludeTop).map(([w]) => w) : [];
    autoExcluded = new Set(top);
    const prev = new Map((await db.query("select wallet,balance from holders")).rows.map(r => [r.wallet, r.balance]));
    const wallets = new Set([...prev.keys()]);
    for (const [w, b] of now) if (eligible(b)) wallets.add(w);

    const held = new Map(); let total = 0;
    for (const w of wallets) {
      if (C.exclude.has(w) || autoExcluded.has(w)) continue;
      const h = Math.min(now.get(w) || 0, prev.get(w) || 0);
      if (!eligible(h)) continue;
      held.set(w, h); total += h;
    }
    const poolBefore = await getPool();
    const dripUsd = total ? poolBefore * C.dripPct : 0;
    const dripCredits = dripUsd / CREDIT_USD;
    const ws = [], bs = [], add = [], sh = [];
    for (const w of wallets) {
      const share = total ? (held.get(w) || 0) / total : 0;
      ws.push(w); bs.push(now.get(w) || 0); add.push(dripCredits * share); sh.push(share);
    }
    await db.query(`
      insert into holders(wallet,balance,credits,rate,share,updated_at)
      select w,b,a,a,s,now() from unnest($1::text[],$2::float8[],$3::float8[],$4::float8[]) as t(w,b,a,s)
      on conflict(wallet) do update set balance=excluded.balance, credits=holders.credits+excluded.credits,
        rate=excluded.rate, share=excluded.share, updated_at=now()`, [ws, bs, add, sh]);
    await setMeta("pool_usd", poolBefore - dripUsd);
    await setMeta("last_drip_usd", dripUsd);
    await setMeta("last_snapshot", Date.now());
    await setMeta("eligible", held.size);
    if (top.length) console.log(`snapshot: not paying top ${top.length} wallet(s): ${top.map(w => w.slice(0, 4) + "…" + w.slice(-4)).join(", ")}`);
    console.log(`snapshot: ${now.size} holders seen, ${held.size} earning, $${dripUsd.toFixed(4)} dripped (${dripCredits.toFixed(1)} credits), pool left $${(poolBefore - dripUsd).toFixed(2)}`);
    return { seen: now.size, earning: held.size, droppedUsd: dripUsd, credits: dripCredits, poolLeftUsd: poolBefore - dripUsd };
  } finally { snapshotRunning = false; }
}
async function maybeSnapshot() {
  try {
    const last = Number(await getMeta("last_snapshot") || 0);
    if (Date.now() - last >= C.intervalMin * 60e3 - 5e3) await snapshot();
  } catch (e) { console.error("snapshot failed:", e.message); }
}

// ---------- HTTP ----------
const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "300kb" }));
const dir = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(dir, "public")));

const isWallet = w => { try { return typeof w === "string" && bs58.decode(w).length === 32; } catch { return false; } };
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: "Server error, try again" }); });

async function auth(req) {
  const t = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (!t) return null;
  const r = await db.query("select wallet from sessions where token=$1 and expires_at>now()", [t]);
  return r.rows[0]?.wallet || null;
}

app.get("/api/config", wrap(async (req, res) => {
  const last = Number(await getMeta("last_snapshot") || 0);
  res.json({
    live: true, mint: C.mint, minHold: C.minHold, creditUsd: CREDIT_USD,
    poolUsd: await getPool(), dripPct: C.dripPct, intervalMin: C.intervalMin, poolPerHour: (await getPool()) * C.dripPct / CREDIT_USD,
    lastDripUsd: Number(await getMeta("last_drip_usd") || 0),
    nextSnapshot: last ? last + C.intervalMin * 60e3 : Date.now() + 60e3,
    models: C.openrouterKey ? Object.values(MODELS).map(m => ({ key: m.key, name: m.name, brand: m.brand, desc: m.desc,
      tasks: m.tasks, image: !!m.image, level: level(m), id: m.id, label: m.label, time: m.time })) : [],
  });
}));

app.get("/api/nonce", wrap(async (req, res) => {
  const wallet = req.query.wallet;
  if (!isWallet(wallet)) return res.status(400).json({ error: "Bad wallet address" });
  const message = `Sign in to Vibe\n\nWallet: ${wallet}\nNonce: ${crypto.randomBytes(16).toString("hex")}\n\nThis only proves you own this wallet. It costs nothing and moves no funds.`;
  await db.query("insert into nonces(wallet,message) values($1,$2) on conflict(wallet) do update set message=excluded.message, created_at=now()", [wallet, message]);
  res.json({ message });
}));

app.post("/api/verify", wrap(async (req, res) => {
  const { wallet, signature } = req.body || {};
  if (!isWallet(wallet) || typeof signature !== "string") return res.status(400).json({ error: "Bad request" });
  const r = await db.query("delete from nonces where wallet=$1 and created_at>now()-interval '10 minutes' returning message", [wallet]);
  const message = r.rows[0]?.message;
  if (!message) return res.status(400).json({ error: "Sign-in expired, try again" });
  const ok = nacl.sign.detached.verify(new TextEncoder().encode(message), Buffer.from(signature, "base64"), bs58.decode(wallet));
  if (!ok) return res.status(401).json({ error: "Signature check failed" });
  const token = crypto.randomBytes(32).toString("hex");
  await db.query("insert into sessions(token,wallet,expires_at) values($1,$2,now()+interval '7 days')", [token, wallet]);
  await db.query("insert into holders(wallet) values($1) on conflict do nothing", [wallet]);
  res.json({ token });
}));

app.get("/api/me", wrap(async (req, res) => {
  const wallet = await auth(req);
  if (!wallet) return res.status(401).json({ error: "Not signed in" });
  const h = (await db.query("select balance,credits,rate,share from holders where wallet=$1", [wallet])).rows[0] || { balance: 0, credits: 0, rate: 0, share: 0 };
  let balance = h.balance;
  try { balance = await liveBalance(wallet); } catch (e) { console.error("balance:", e.message); }
  const last = Number(await getMeta("last_snapshot") || 0);
  res.json({ wallet, balance, eligible: eligible(balance), share: h.share, credits: h.credits, ratePerHour: h.rate * 60 / C.intervalMin, perPayout: h.rate,
    nextSnapshot: last ? last + C.intervalMin * 60e3 : Date.now() + 60e3 });
}));

app.get("/api/top", wrap(async (req, res) => {
  const r = await db.query("select wallet,balance,rate from holders where balance>0 order by balance desc limit 20");
  res.json(r.rows.filter(x => !C.exclude.has(x.wallet) && !autoExcluded.has(x.wallet)).slice(0, 10)
    .map(x => ({ wallet: x.wallet.slice(0, 4) + "…" + x.wallet.slice(-4), balance: x.balance, perDay: x.rate * 1440 / C.intervalMin })));
}));

const hits = new Map();
const limited = w => {
  const now = Date.now(), arr = (hits.get(w) || []).filter(t => now - t < 60e3);
  arr.push(now); hits.set(w, arr);
  return arr.length > 10;
};

async function callModel(m, messages, wallet) {
  const body = { model: m.id, messages: [{ role: "system", content: SYSTEM }, ...messages], max_tokens: C.maxOut, user: wallet };
  if (m.image) body.modalities = ["image", "text"];
  const r = await fetch(`${OR_BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${C.openrouterKey}`,
      ...(C.siteUrl ? { "HTTP-Referer": C.siteUrl } : {}), "X-Title": "Vibe" },
    body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error?.message || `OpenRouter ${r.status}`);
  const msg = j.choices?.[0]?.message || {};
  const text = typeof msg.content === "string" ? msg.content
    : (msg.content || []).filter(p => p.type === "text").map(p => p.text).join("");
  const images = (msg.images || []).map(i => i.image_url?.url).filter(u => typeof u === "string" && u.startsWith("data:image/"));
  const u = j.usage || {};
  const usd = typeof u.cost === "number" ? u.cost : (u.prompt_tokens || 0) * m.pIn + (u.completion_tokens || 0) * m.pOut;
  return { text, images, usd };
}

app.post("/api/chat", wrap(async (req, res) => {
  const wallet = await auth(req);
  if (!wallet) return res.status(401).json({ error: "Not signed in" });
  const { model, messages } = req.body || {};
  const m = MODELS[model];
  if (!m || !C.openrouterKey) return res.status(400).json({ error: "This model isn't available right now" });
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "Empty chat" });

  // keep the last 20 turns, alternate user/assistant, start with user
  let msgs = messages.slice(-20).filter(x => x && (x.role === "user" || x.role === "assistant") && typeof x.content === "string" && x.content.trim())
    .map(x => ({ role: x.role, content: x.content.slice(0, 8000) }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  msgs = msgs.filter((x, i) => i === 0 || x.role !== msgs[i - 1].role);
  if (!msgs.length || msgs.at(-1).role !== "user") return res.status(400).json({ error: "Last message must be yours" });
  if (limited(wallet)) return res.status(429).json({ error: "Slow down: 10 messages a minute max" });

  const spentToday = (await db.query("select coalesce(sum(cost_usd),0) s from usage where at>date_trunc('day',now())")).rows[0].s;
  if (spentToday >= C.dailyCapUsd) return res.status(503).json({ error: "Today's AI budget is used up. Back after midnight UTC." });

  // reserve the worst-case cost up front so parallel requests can't overspend
  const chars = msgs.reduce((s, x) => s + x.content.length, 0) + SYSTEM.length;
  const reserveUsd = (chars / 3) * m.pIn + C.maxOut * m.pOut + (m.image ? C.imageReserveUsd : 0);
  const reserve = reserveUsd / CREDIT_USD;
  const held = await db.query("update holders set credits=credits-$1 where wallet=$2 and credits>=$1 returning credits", [reserve, wallet]);
  if (!held.rowCount) return res.status(402).json({ error: `Not enough credits for ${m.name} (needs up to ${reserve.toFixed(0)}). Pick a cheaper model or hold more $VIBE.` });

  let out;
  try { out = await callModel(m, msgs, wallet); }
  catch (e) {
    await db.query("update holders set credits=credits+$1 where wallet=$2", [reserve, wallet]);
    console.error("model error:", m.id, e.message);
    return res.status(502).json({ error: `${m.name} didn't answer. Your credits were refunded.` });
  }
  const spent = out.usd / CREDIT_USD;
  const after = await db.query("update holders set credits=credits+$1 where wallet=$2 returning credits", [reserve - spent, wallet]);
  await db.query("insert into usage(wallet,model,cost_usd) values($1,$2,$3)", [wallet, m.id, out.usd]);
  res.json({ reply: out.text, images: out.images, spent, credits: after.rows[0].credits });
}));

// Add fee money to the pool after topping up OpenRouter: POST /api/admin/fund?key=YOUR_ADMIN_KEY&usd=300
app.post("/api/admin/fund", wrap(async (req, res) => {
  if (!C.adminKey || req.query.key !== C.adminKey) return res.status(403).json({ error: "Forbidden" });
  const usd = Number(req.query.usd);
  if (!Number.isFinite(usd) || usd === 0 || Math.abs(usd) > 1e6) return res.status(400).json({ error: "Give usd, e.g. &usd=300 (negative to remove)" });
  const pool = Math.max(0, (await getPool()) + usd);
  await setMeta("pool_usd", pool);
  console.log(`pool: ${usd > 0 ? "added" : "removed"} $${Math.abs(usd)}, now $${pool.toFixed(2)}`);
  res.json({ poolUsd: pool, nextDripUsd: pool * C.dripPct });
}));
// Pool status: GET /api/admin/status?key=YOUR_ADMIN_KEY
app.get("/api/admin/status", wrap(async (req, res) => {
  if (!C.adminKey || req.query.key !== C.adminKey) return res.status(403).json({ error: "Forbidden" });
  const owed = (await db.query("select coalesce(sum(credits),0) c from holders")).rows[0].c * CREDIT_USD;
  const spentToday = (await db.query("select coalesce(sum(cost_usd),0) s from usage where at>date_trunc('day',now())")).rows[0].s;
  res.json({ poolUsd: await getPool(), dripPercent: C.dripPct * 100, payoutEveryMinutes: C.intervalMin, nextDripUsd: (await getPool()) * C.dripPct,
    holdersCreditsUsd: owed, spentTodayUsd: spentToday, lastDripUsd: Number(await getMeta("last_drip_usd") || 0),
    earningWallets: Number(await getMeta("eligible") || 0) });
}));

// Manual snapshot for testing: /api/admin/snapshot?key=YOUR_ADMIN_KEY
app.post("/api/admin/snapshot", wrap(async (req, res) => {
  if (!C.adminKey || req.query.key !== C.adminKey) return res.status(403).json({ error: "Forbidden" });
  res.json(await snapshot());
}));

app.listen(C.port, () => {
  console.log(`Vibe on :${C.port} · mint ${C.mint || "(not set, test balances only)"} · AI ${C.openrouterKey ? "on" : "OFF: set OPENROUTER_API_KEY"}`);
  loadModels().catch(e => console.error("model list failed:", e.message));
  setInterval(() => loadModels().catch(e => console.error("model list failed:", e.message)), 6 * 3600e3);
  maybeSnapshot();
  setInterval(maybeSnapshot, 60e3);
  setInterval(() => db.query("delete from sessions where expires_at<now()").catch(() => {}), 3600e3);
});
