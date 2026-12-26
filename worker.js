// GA8 deployed services: durable ledger + merkle vault + codebreaker solver
const KEYS = {
  ledger: "__LEDGER_KEY__",
  merkle: "__MERKLE_KEY__",
  codebreaker: "__CODEBREAKER_KEY__",
};
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "*",
  "content-type": "application/json",
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: CORS });

async function hmacHex(key, msg) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey(
    "raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(String(msg)));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(bytes) {
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const hexToBytes = (hex) => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
};
const concat = (...arrs) => {
  const len = arrs.reduce((a, x) => a + x.length, 0);
  const out = new Uint8Array(len); let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
};

// ---------- Merkle (RFC 6962) ----------
async function leafHash(data) {
  return sha256Hex(concat(new Uint8Array([0]), new TextEncoder().encode(String(data))));
}
async function nodeHash(leftHex, rightHex) {
  return sha256Hex(concat(new Uint8Array([1]), hexToBytes(leftHex), hexToBytes(rightHex)));
}
function largestPow2Below(n) { let k = 1; while (k * 2 < n) k *= 2; return k; }
async function mth(leafHashes) {
  const n = leafHashes.length;
  if (n === 0) return sha256Hex(new Uint8Array(0));
  if (n === 1) return leafHashes[0];
  const k = largestPow2Below(n);
  return nodeHash(await mth(leafHashes.slice(0, k)), await mth(leafHashes.slice(k)));
}
async function auditPath(m, leafHashes) {
  const n = leafHashes.length;
  if (n <= 1) return [];
  const k = largestPow2Below(n);
  if (m < k) {
    const p = await auditPath(m, leafHashes.slice(0, k));
    p.push(await mth(leafHashes.slice(k)));
    return p;
  }
  const p = await auditPath(m - k, leafHashes.slice(k));
  p.push(await mth(leafHashes.slice(0, k)));
  return p;
}

// ---------- Codebreaker ----------
let CB = null;
function buildCodes(spec) {
  const len = (spec && spec.length) || 4;
  const symbols = (spec && spec.symbols) || [0,1,2,3,4,5,6,7,8,9];
  const distinct = !spec || spec.distinct !== false;
  const codes = [];
  const cur = [];
  const used = new Set();
  (function rec(pos) {
    if (pos === len) { codes.push([...cur]); return; }
    for (const s of symbols) {
      if (distinct && used.has(s)) continue;
      used.add(s); cur.push(s); rec(pos + 1); cur.pop(); used.delete(s);
    }
  })(0);
  const digits = new Uint8Array(codes.length * len);
  const masks = new Uint16Array(codes.length);
  codes.forEach((c, i) => {
    c.forEach((d, p) => { digits[i * len + p] = d; masks[i] |= (1 << d); });
  });
  return { codes, digits, masks, len };
}
const POP = new Uint8Array(1024);
for (let i = 1; i < 1024; i++) POP[i] = POP[i >> 1] + (i & 1);
function scoreIdx(g, s, len) {
  let bulls = 0;
  const gd = CB.digits, base0 = g * len, base1 = s * len;
  for (let p = 0; p < len; p++) if (gd[base0 + p] === gd[base1 + p]) bulls++;
  const hits = POP[CB.masks[g] & CB.masks[s]];
  return [bulls, hits - bulls];
}
function codebreakerGuess(spec, history) {
  const key = JSON.stringify(spec || {});
  if (!CB || CB.key !== key) { CB = { ...buildCodes(spec), key }; }
  const { codes, len } = CB;
  let cands = codes.map((_, i) => i);
  for (const h of history || []) {
    const g = codes.findIndex((c) => JSON.stringify(c) === JSON.stringify(h.guess));
    if (g < 0) continue;
    cands = cands.filter((s) => {
      const [b, c] = scoreIdx(g, s, len);
      return b === h.bulls && c === h.cows;
    });
  }
  if (cands.length === 0) return codes[0];
  if (cands.length === 1) return codes[cands[0]];
  if (!history || history.length === 0) {
    const first = codes.findIndex((c) => c.join("") === "0123");
    return codes[first >= 0 ? first : cands[0]];
  }
  const candSet = new Set(cands);
  const guessOrder = [...cands, ...codes.map((_, i) => i).filter((i) => !candSet.has(i))];
  let best = null, bestWorst = Infinity, bestSum = Infinity;
  const counts = new Int32Array(25);
  for (const g of guessOrder) {
    counts.fill(0);
    let worst = 0, aborted = false;
    for (const s of cands) {
      const [b, c] = scoreIdx(g, s, len);
      const v = ++counts[b * 5 + c];
      if (v > worst) { worst = v; if (worst > bestWorst || (worst === bestWorst && g > best)) { aborted = true; break; } }
    }
    if (aborted) continue;
    let sumSq = 0;
    for (let i = 0; i < 25; i++) sumSq += counts[i] * counts[i];
    if (worst < bestWorst || (worst === bestWorst && sumSq < bestSum)) {
      bestWorst = worst; bestSum = sumSq; best = g;
      if (worst === 1) break;
    }
  }
  return codes[best === null ? cands[0] : best];
}

// ---------- Durable Object state ----------
export class StateDO {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async getState() { return (await this.ctx.storage.get("s")) || { ledger: {}, merkle: {} }; }
  async putState(s) { await this.ctx.storage.put("s", s); }
  async fetch(request) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean); // [svc, action]
    const svc = parts[0], action = parts[1];
    const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};
    const st = await this.getState();
    if (svc === "ledger" && action === "apply") {
      const run = String(body.run_id ?? ""), key = String(body.key ?? "");
      const runSt = (st.ledger[run] ||= { balances: {}, seen: {} });
      if (key in runSt.seen) {
        const acct = runSt.seen[key];
        return json({ balance: runSt.balances[acct] ?? 0, applied: false });
      }
      const op = body.op || {};
      const acct = String(op.account ?? ""), delta = Number(op.delta ?? 0);
      runSt.balances[acct] = (runSt.balances[acct] ?? 0) + delta;
      runSt.seen[key] = acct;
      await this.putState(st);
      return json({ balance: runSt.balances[acct], applied: true });
    }
    if (svc === "ledger" && action === "state") {
      const run = String(url.searchParams.get("run_id") ?? "");
      return json({ balances: (st.ledger[run] || {}).balances || {} });
    }
    if (svc === "merkle" && action === "reset") {
      const run = String(body.run_id ?? "");
      st.merkle[run] = [];
      await this.putState(st);
      return json({ ok: true });
    }
    if (svc === "merkle" && action === "append") {
      const run = String(body.run_id ?? "");
      const log = (st.merkle[run] ||= []);
      log.push(body.data ?? "");
      const leafHashes = [];
      for (const d of log) leafHashes.push(await leafHash(d));
      const root = await mth(leafHashes);
      await this.putState(st);
      return json({ index: log.length - 1, leaf_hash: leafHashes[leafHashes.length - 1], root });
    }
    if (svc === "merkle" && action === "proof") {
      const run = String(url.searchParams.get("run_id") ?? "");
      const idx = Number(url.searchParams.get("index"));
      const log = st.merkle[run] || [];
      if (!Number.isInteger(idx) || idx < 0 || idx >= log.length)
        return json({ error: "index out of range" }, 404);
      const leafHashes = [];
      for (const d of log) leafHashes.push(await leafHash(d));
      const root = await mth(leafHashes);
      const audit_path = await auditPath(idx, leafHashes);
      return json({ leaf_hash: leafHashes[idx], root, audit_path });
    }
    return json({ error: "unknown state action" }, 404);
  }
}


const MODEL_MZN = "__MODEL_MZN_JSON__";
const SKILL_TEXT_TEMPLATE = "# TDS Video Finder \u2014 find the lecture moment for a doubt\n\nDATA URL (call it $DATA): %%ORIGIN%%/\n\nYou must find YouTube links (with timestamps) in TDS lecture videos that discuss the topic in the doubt. Work only with bash + curl. Finish with ONLY a JSON reply.\n\n## Step 1: download the transcript corpus (once)\n\n```bash\nmkdir -p /tmp/vf\ncurl -sL %%ORIGIN%%/corpus | gzip -d > /tmp/vf/c.tsv\nwc -l /tmp/vf/c.tsv\n```\n\nEach line is: `VIDEO_ID<TAB>START_SECONDS<TAB>TRANSCRIPT_TEXT` (30-second windows).\n\n## Step 2: pick keywords from the doubt\n\nTake 2\u20135 content words (tools, names, actions) from the doubt. Expand with synonyms when useful:\ndeploy\u2192deploy,host,cloud; docker\u2192docker,container; git\u2192git,github; rag\u2192retrieval,embedding,index; api\u2192api,endpoint,request; error\u2192error,fails,fix; install\u2192install,setup; \"google cloud\"\u2192\"google cloud\",gcp,\"cloud run\"; excel\u2192excel,sheet,cell; sql\u2192sql,query,table; scrape\u2192scraping,crawl,scrape; llm\u2192llm,\"large language model\",prompt; secret\u2192secret,key,token,environment.\n\n## Step 3: rank videos by keyword hits\n\nFor each keyword K run:\n\n```bash\ngrep -i -F \"$K\" /tmp/vf/c.tsv | cut -f1 | sort | uniq -c | sort -nr | head -3\n```\n\nThe best video is the one with the highest hit count (ideally top for several keywords). Note the top 2\u20133 candidate video IDs.\n\n## Step 4: get timestamps for a chosen video\n\n```bash\nawk -F'\\t' -v v=VIDEO_ID '$1==v' /tmp/vf/c.tsv | grep -i -F \"$K\" | head -5\n```\n\nColumn 2 is the start second. Print the full matching lines and check the text really discusses the doubt's topic. If a window is only partly on-topic, also look at the neighbouring lines (start \u00b130, \u00b160) for the same video and use the start of the on-topic discussion.\n\n## Step 5: reply\n\nOutput ONLY this JSON (no other text), best match first, at most 5 links, distinct videos:\n\n```json\n{\"question\": \"<the doubt>\", \"links\": [\"https://www.youtube.com/watch?v=VIDEO_ID&t=SECONDSs\", \"https://www.youtube.com/watch?v=OTHER_ID&t=SECONDSs\"]}\n```\n\nRules:\n- SECONDS is the integer start second from column 2 of the matching corpus line.\n- Keep the format exactly `https://www.youtube.com/watch?v=<id>&t=<seconds>s`.\n- If a keyword gives no hits, try a shorter stem (first 5 letters) or a synonym from Step 2.\n- Prefer the video where the topic is discussed most (highest counts in Step 3), not just mentioned once.\n";
const CORPUS_URL = "https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-videofinder-22f2000145@master/corpus.tsv.gz";

// ---------- Worker entry ----------
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "model.mzn") {
      return new Response(MODEL_MZN, { headers: { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" } });
    }
    if (parts[0] === "skill") {
      const text = SKILL_TEXT_TEMPLATE.replaceAll("%%ORIGIN%%", url.origin);
      return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" } });
    }
    if (parts[0] === "corpus") {
      const up = await fetch(CORPUS_URL);
      const body = await up.arrayBuffer();
      return new Response(body, { headers: { "content-type": "application/gzip", "access-control-allow-origin": "*", "content-length": String(body.byteLength) } });
    }
    const svc = parts[0];
    const rest = "/" + parts.slice(1).join("/");
    if (!["ledger", "merkle", "codebreaker"].includes(svc))
      return json({ ok: true, services: ["ledger", "merkle", "codebreaker"] });
    if (rest === "/attest" || parts[1] === "attest") {
      const nonce = url.searchParams.get("nonce") ?? "";
      return json({ proof: await hmacHex(KEYS[svc], nonce) });
    }
    if (svc === "codebreaker" && parts[1] === "guess") {
      const body = await request.json().catch(() => ({}));
      const guess = codebreakerGuess(body.spec, body.history || []);
      return json({ guess });
    }
    // ledger + merkle go through the Durable Object
    const stub = env.STATE.get(env.STATE.idFromName("ga8-state"));
    const fwd = new Request("https://do/" + parts.join("/") + url.search, request);
    return stub.fetch(fwd);
  },
};
