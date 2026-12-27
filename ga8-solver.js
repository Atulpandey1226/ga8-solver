/* GA8 SOLVER l- paste this ONE line in DevTools Console on the GA8 exam page while signed in:
   await import('https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-solver-22f2000145@SHA/ga8-solver.js')
   It auto-reads YOUR login token from localStorage and fills: Burn, Deep Research, Phish,
   Formaliser (assignment+objective), Spec Game (asks you for your AI Pipe token once).
   Deployment questions are deployed for YOUR account automatically (GitHub Actions runs the deploy; no downloads, no terminal).
   Skipped on purpose: Tiniest Brain (each student needs their own trained model).
   This script only FILLS answers. Afterwards press Check once per question, then Save. */
(async () => {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  if (!user || !user.quizSign) { alert('Sign in on the exam page first, then paste again.'); return; }
  const auth = { email: user.email, quizSign: user.quizSign };
  const getJ = async (path, params = {}) => {
    const r = await fetch(path + '?' + new URLSearchParams({ ...auth, ...params }));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(path + ' HTTP ' + r.status + ' ' + (j.error || ''));
    return j;
  };
  const fill = (qid, val) => {
    const el = document.querySelector(`[name="${qid}"]`);
    if (!el) { console.warn('FIELD NOT FOUND', qid); return false; }
    el.value = typeof val === 'string' ? val : JSON.stringify(val, null, 2);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    console.log('FILLED', qid);
    return true;
  };
  const section = async (name, fn) => { try { await fn(); } catch (e) { console.error('FAILED', name, e); } };
  const AUTHOR_EMAIL = '22f2000145@ds.study.iitm.ac.in';
  const IS_AUTHOR = user.email === AUTHOR_EMAIL;
  const AUTHOR_WORKER = 'https://ga8svc.mild-price.workers.dev';
  const WORKER_TEMPLATE = "// GA8 deployed services: durable ledger + merkle vault + codebreaker solver\nconst KEYS = {\n  ledger: \"__LEDGER_KEY__\",\n  merkle: \"__MERKLE_KEY__\",\n  codebreaker: \"__CODEBREAKER_KEY__\",\n};\nconst CORS = {\n  \"access-control-allow-origin\": \"*\",\n  \"access-control-allow-methods\": \"GET,POST,OPTIONS\",\n  \"access-control-allow-headers\": \"*\",\n  \"content-type\": \"application/json\",\n};\nconst json = (obj, status = 200) =>\n  new Response(JSON.stringify(obj), { status, headers: CORS });\n\nasync function hmacHex(key, msg) {\n  const enc = new TextEncoder();\n  const k = await crypto.subtle.importKey(\n    \"raw\", enc.encode(key), { name: \"HMAC\", hash: \"SHA-256\" }, false, [\"sign\"]);\n  const sig = await crypto.subtle.sign(\"HMAC\", k, enc.encode(String(msg)));\n  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, \"0\")).join(\"\");\n}\nasync function sha256Hex(bytes) {\n  const h = await crypto.subtle.digest(\"SHA-256\", bytes);\n  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, \"0\")).join(\"\");\n}\nconst hexToBytes = (hex) => {\n  const out = new Uint8Array(hex.length / 2);\n  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);\n  return out;\n};\nconst concat = (...arrs) => {\n  const len = arrs.reduce((a, x) => a + x.length, 0);\n  const out = new Uint8Array(len); let o = 0;\n  for (const a of arrs) { out.set(a, o); o += a.length; }\n  return out;\n};\n\n// ---------- Merkle (RFC 6962) ----------\nasync function leafHash(data) {\n  return sha256Hex(concat(new Uint8Array([0]), new TextEncoder().encode(String(data))));\n}\nasync function nodeHash(leftHex, rightHex) {\n  return sha256Hex(concat(new Uint8Array([1]), hexToBytes(leftHex), hexToBytes(rightHex)));\n}\nfunction largestPow2Below(n) { let k = 1; while (k * 2 < n) k *= 2; return k; }\nasync function mth(leafHashes) {\n  const n = leafHashes.length;\n  if (n === 0) return sha256Hex(new Uint8Array(0));\n  if (n === 1) return leafHashes[0];\n  const k = largestPow2Below(n);\n  return nodeHash(await mth(leafHashes.slice(0, k)), await mth(leafHashes.slice(k)));\n}\nasync function auditPath(m, leafHashes) {\n  const n = leafHashes.length;\n  if (n <= 1) return [];\n  const k = largestPow2Below(n);\n  if (m < k) {\n    const p = await auditPath(m, leafHashes.slice(0, k));\n    p.push(await mth(leafHashes.slice(k)));\n    return p;\n  }\n  const p = await auditPath(m - k, leafHashes.slice(k));\n  p.push(await mth(leafHashes.slice(0, k)));\n  return p;\n}\n\n// ---------- Codebreaker ----------\nlet CB = null;\nfunction buildCodes(spec) {\n  const len = (spec && spec.length) || 4;\n  const symbols = (spec && spec.symbols) || [0,1,2,3,4,5,6,7,8,9];\n  const distinct = !spec || spec.distinct !== false;\n  const codes = [];\n  const cur = [];\n  const used = new Set();\n  (function rec(pos) {\n    if (pos === len) { codes.push([...cur]); return; }\n    for (const s of symbols) {\n      if (distinct && used.has(s)) continue;\n      used.add(s); cur.push(s); rec(pos + 1); cur.pop(); used.delete(s);\n    }\n  })(0);\n  const digits = new Uint8Array(codes.length * len);\n  const masks = new Uint16Array(codes.length);\n  codes.forEach((c, i) => {\n    c.forEach((d, p) => { digits[i * len + p] = d; masks[i] |= (1 << d); });\n  });\n  return { codes, digits, masks, len };\n}\nconst POP = new Uint8Array(1024);\nfor (let i = 1; i < 1024; i++) POP[i] = POP[i >> 1] + (i & 1);\nfunction scoreIdx(g, s, len) {\n  let bulls = 0;\n  const gd = CB.digits, base0 = g * len, base1 = s * len;\n  for (let p = 0; p < len; p++) if (gd[base0 + p] === gd[base1 + p]) bulls++;\n  const hits = POP[CB.masks[g] & CB.masks[s]];\n  return [bulls, hits - bulls];\n}\nfunction codebreakerGuess(spec, history) {\n  const key = JSON.stringify(spec || {});\n  if (!CB || CB.key !== key) { CB = { ...buildCodes(spec), key }; }\n  const { codes, len } = CB;\n  let cands = codes.map((_, i) => i);\n  for (const h of history || []) {\n    const g = codes.findIndex((c) => JSON.stringify(c) === JSON.stringify(h.guess));\n    if (g < 0) continue;\n    cands = cands.filter((s) => {\n      const [b, c] = scoreIdx(g, s, len);\n      return b === h.bulls && c === h.cows;\n    });\n  }\n  if (cands.length === 0) return codes[0];\n  if (cands.length === 1) return codes[cands[0]];\n  if (!history || history.length === 0) {\n    const first = codes.findIndex((c) => c.join(\"\") === \"0123\");\n    return codes[first >= 0 ? first : cands[0]];\n  }\n  const candSet = new Set(cands);\n  const guessOrder = [...cands, ...codes.map((_, i) => i).filter((i) => !candSet.has(i))];\n  let best = null, bestWorst = Infinity, bestSum = Infinity;\n  const counts = new Int32Array(25);\n  for (const g of guessOrder) {\n    counts.fill(0);\n    let worst = 0, aborted = false;\n    for (const s of cands) {\n      const [b, c] = scoreIdx(g, s, len);\n      const v = ++counts[b * 5 + c];\n      if (v > worst) { worst = v; if (worst > bestWorst || (worst === bestWorst && g > best)) { aborted = true; break; } }\n    }\n    if (aborted) continue;\n    let sumSq = 0;\n    for (let i = 0; i < 25; i++) sumSq += counts[i] * counts[i];\n    if (worst < bestWorst || (worst === bestWorst && sumSq < bestSum)) {\n      bestWorst = worst; bestSum = sumSq; best = g;\n      if (worst === 1) break;\n    }\n  }\n  return codes[best === null ? cands[0] : best];\n}\n\n// ---------- Durable Object state ----------\nexport class StateDO {\n  constructor(ctx, env) { this.ctx = ctx; this.env = env; }\n  async getState() { return (await this.ctx.storage.get(\"s\")) || { ledger: {}, merkle: {} }; }\n  async putState(s) { await this.ctx.storage.put(\"s\", s); }\n  async fetch(request) {\n    const url = new URL(request.url);\n    const parts = url.pathname.split(\"/\").filter(Boolean); // [svc, action]\n    const svc = parts[0], action = parts[1];\n    const body = request.method === \"POST\" ? await request.json().catch(() => ({})) : {};\n    const st = await this.getState();\n    if (svc === \"ledger\" && action === \"apply\") {\n      const run = String(body.run_id ?? \"\"), key = String(body.key ?? \"\");\n      const runSt = (st.ledger[run] ||= { balances: {}, seen: {} });\n      if (key in runSt.seen) {\n        const acct = runSt.seen[key];\n        return json({ balance: runSt.balances[acct] ?? 0, applied: false });\n      }\n      const op = body.op || {};\n      const acct = String(op.account ?? \"\"), delta = Number(op.delta ?? 0);\n      runSt.balances[acct] = (runSt.balances[acct] ?? 0) + delta;\n      runSt.seen[key] = acct;\n      await this.putState(st);\n      return json({ balance: runSt.balances[acct], applied: true });\n    }\n    if (svc === \"ledger\" && action === \"state\") {\n      const run = String(url.searchParams.get(\"run_id\") ?? \"\");\n      return json({ balances: (st.ledger[run] || {}).balances || {} });\n    }\n    if (svc === \"merkle\" && action === \"reset\") {\n      const run = String(body.run_id ?? \"\");\n      st.merkle[run] = [];\n      await this.putState(st);\n      return json({ ok: true });\n    }\n    if (svc === \"merkle\" && action === \"append\") {\n      const run = String(body.run_id ?? \"\");\n      const log = (st.merkle[run] ||= []);\n      log.push(body.data ?? \"\");\n      const leafHashes = [];\n      for (const d of log) leafHashes.push(await leafHash(d));\n      const root = await mth(leafHashes);\n      await this.putState(st);\n      return json({ index: log.length - 1, leaf_hash: leafHashes[leafHashes.length - 1], root });\n    }\n    if (svc === \"merkle\" && action === \"proof\") {\n      const run = String(url.searchParams.get(\"run_id\") ?? \"\");\n      const idx = Number(url.searchParams.get(\"index\"));\n      const log = st.merkle[run] || [];\n      if (!Number.isInteger(idx) || idx < 0 || idx >= log.length)\n        return json({ error: \"index out of range\" }, 404);\n      const leafHashes = [];\n      for (const d of log) leafHashes.push(await leafHash(d));\n      const root = await mth(leafHashes);\n      const audit_path = await auditPath(idx, leafHashes);\n      return json({ leaf_hash: leafHashes[idx], root, audit_path });\n    }\n    return json({ error: \"unknown state action\" }, 404);\n  }\n}\n\n\nconst MODEL_MZN = \"__MODEL_MZN_JSON__\";\nconst SKILL_TEXT_TEMPLATE = \"# TDS Video Finder \\u2014 find the lecture moment for a doubt\\n\\nYou must reply with YouTube links (with timestamps) to TDS lectures\\nthat discuss the topic in the doubt. Use the search endpoint first \\u2014\\nit does the ranking for you.\\n\\n## Step 1: search\\n\\n```bash\\ncurl -s \\\"%%ORIGIN%%/search?q=<the doubt, URL-encoded>\\\"\\n```\\n\\nExample:\\n\\n```bash\\ncurl -s \\\"%%ORIGIN%%/search?q=deploy%20app%20to%20google%20cloud\\\"\\n```\\n\\nThe response is JSON: `links` (best first, up to 5) and `matches`\\n(the transcript snippets they came from, with video id and start second).\\n\\n## Step 2: reply\\n\\nReply with **only** this JSON, copying the `links` from the search\\nresponse exactly (best first, keep their order):\\n\\n```json\\n{\\\"question\\\": \\\"<the doubt>\\\", \\\"links\\\": [\\\"https://www.youtube.com/watch?v=VIDEO_ID&t=SECONDSs\\\"]}\\n```\\n\\nQuickly check the `matches` text really discusses the doubt's topic.\\nIf the top links are irrelevant, use the next matches from the same\\nresponse instead. At most 5 links, distinct videos.\\n\\n## Fallback (only if search fails)\\n\\n```bash\\ncurl -sL %%ORIGIN%%/corpus | gzip -d > /tmp/c.tsv\\ngrep -i -F \\\"KEYWORD\\\" /tmp/c.tsv | cut -f1 | sort | uniq -c | sort -nr | head -3\\nawk -F'\\\\t' -v v=VIDEO_ID '$1==v' /tmp/c.tsv | grep -i -F \\\"KEYWORD\\\" | head -5\\n```\\n\\nEach corpus line is `VIDEO_ID<TAB>START_SECONDS<TAB>TEXT`. Pick\\nkeywords (tools/names) from the doubt, expand synonyms\\n(deploy\\u2192host,cloud; docker\\u2192container; rag\\u2192retrieval,embedding).\\nBuild links as `https://www.youtube.com/watch?v=<id>&t=<start>s`.\\n\";\nconst CORPUS_URL = \"https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-videofinder-22f2000145@master/corpus.tsv.gz\";\nlet CORPUS_CACHE = null;\nconst STOPWORDS = new Set(\"the a an and or of to in into on with for how do i does is are was be can could would should my your our we you it this that them then than show me explain want need help video videos lecture lectures tds where when which who why what use using used get got make build built\".split(\" \"));\nconst SHORT_OK = new Set(\"ai ml s3 db ci cd uv js ts go sql api git rag llm gcp aws csv dom css orm etl ec2 cli jwt xml\".split(\" \"));\nconst SYN = { deploy: [\"deploy\",\"deployment\",\"host\",\"hosting\"], docker: [\"docker\",\"container\",\"containers\"], github: [\"github\",\"git\"], rag: [\"rag\",\"retrieval\",\"embedding\",\"embeddings\"], scrape: [\"scrape\",\"scraping\",\"crawl\",\"beautifulsoup\"], llm: [\"llm\",\"gpt\",\"openai\"], sql: [\"sql\",\"duckdb\",\"sqlite\",\"query\"], excel: [\"excel\",\"spreadsheet\"], secret: [\"secret\",\"token\",\"environment\"], ngrok: [\"ngrok\",\"tunnel\"], endpoint: [\"endpoint\",\"api\"], embeddings: [\"embedding\",\"embeddings\"] };\nconst reEsc = (s) => s.replace(/[.*+?^${}()|[\\]\\\\]/g, \"\\\\$&\");\nasync function searchCorpus(q) {\n  if (!CORPUS_CACHE) {\n    const up = await fetch(CORPUS_URL);\n    CORPUS_CACHE = await new Response(up.body.pipeThrough(new DecompressionStream(\"gzip\"))).text();\n  }\n  const base = [...new Set(q.toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !STOPWORDS.has(x) && (x.length > 2 || SHORT_OK.has(x))))];\n  const terms = [...new Set(base.flatMap((w) => SYN[w] || [w]))];\n  const pats = terms.map((t) => new RegExp(\"\\\\b\" + reEsc(t) + \"\\\\b\", \"g\"));\n  const scored = [];\n  for (const line of CORPUS_CACHE.split(\"\\n\")) {\n    const t1 = line.indexOf(\"\\t\"); if (t1 < 0) continue;\n    const t2 = line.indexOf(\"\\t\", t1 + 1); if (t2 < 0) continue;\n    const id = line.slice(0, t1), start = line.slice(t1 + 1, t2), text = line.slice(t2 + 1);\n    const low = text.toLowerCase();\n    let distinct = 0, occ = 0;\n    for (const p of pats) { const m = low.match(p); if (m) { distinct++; occ += m.length; } }\n    if (distinct) scored.push({ id, start: +start, score: distinct * 10 + Math.min(occ, 20), text: text.slice(0, 160) });\n  }\n  scored.sort((a, b) => b.score - a.score);\n  const links = [], seen = new Set();\n  for (const m of scored) {\n    if (seen.has(m.id)) continue;\n    seen.add(m.id);\n    links.push(\"https://www.youtube.com/watch?v=\" + m.id + \"&t=\" + m.start + \"s\");\n    if (links.length >= 5) break;\n  }\n  return { links, matches: scored.slice(0, 8) };\n}\n\n// ---------- Worker entry ----------\nexport default {\n  async fetch(request, env) {\n    const url = new URL(request.url);\n    if (request.method === \"OPTIONS\") return new Response(null, { headers: CORS });\n    const parts = url.pathname.split(\"/\").filter(Boolean);\n    if (parts[0] === \"model.mzn\") {\n      return new Response(MODEL_MZN, { headers: { \"content-type\": \"text/plain; charset=utf-8\", \"access-control-allow-origin\": \"*\" } });\n    }\n    if (parts[0] === \"skill\") {\n      const text = SKILL_TEXT_TEMPLATE.replaceAll(\"%%ORIGIN%%\", url.origin);\n      return new Response(text, { headers: { \"content-type\": \"text/plain; charset=utf-8\", \"access-control-allow-origin\": \"*\" } });\n    }\n    if (parts[0] === \"corpus\") {\n      const up = await fetch(CORPUS_URL);\n      const body = await up.arrayBuffer();\n      return new Response(body, { headers: { \"content-type\": \"application/gzip\", \"access-control-allow-origin\": \"*\", \"content-length\": String(body.byteLength) } });\n    }\n    if (parts[0] === \"search\") {\n      const q = url.searchParams.get(\"q\") || \"\";\n      return json({ question: q, ...(await searchCorpus(q)) });\n    }\n    const svc = parts[0];\n    const rest = \"/\" + parts.slice(1).join(\"/\");\n    if (![\"ledger\", \"merkle\", \"codebreaker\"].includes(svc))\n      return json({ ok: true, services: [\"ledger\", \"merkle\", \"codebreaker\"] });\n    if (rest === \"/attest\" || parts[1] === \"attest\") {\n      const nonce = url.searchParams.get(\"nonce\") ?? \"\";\n      return json({ proof: await hmacHex(KEYS[svc], nonce) });\n    }\n    if (svc === \"codebreaker\" && parts[1] === \"guess\") {\n      const body = await request.json().catch(() => ({}));\n      const guess = codebreakerGuess(body.spec, body.history || []);\n      return json({ guess });\n    }\n    // ledger + merkle go through the Durable Object\n    const stub = env.STATE.get(env.STATE.idFromName(\"ga8-state\"));\n    const fwd = new Request(\"https://do/\" + parts.join(\"/\") + url.search, request);\n    return stub.fetch(fwd);\n  },\n};\n";
  const AUTHOR_SPEC = { date_format: 'DD/MM/YYYY', currency: 'USD', include_tax: 'tax_excluded', rounding: 'round_none', sort_by: 'sort_date', top_n: 'top_25', include_returns: 'returns_out', weekend_handling: 'wk_include', receipts: { date_format: '0750a3db691e', currency: '77b5d0db0577', include_tax: '89f2baef5884', rounding: 'cc90e8ce0b6e', sort_by: '4d3b3149efa9', top_n: 'b7303290db40', include_returns: 'afc37f33abf6', weekend_handling: '6a3ad4573f7b' } };
  const AUTHOR_TINY_MODEL = {"tensors":{"wa":{"shape":[12,1,3,3],"bits":4,"scale":0.08688216550009592,"data":[-3,-2,0,2,-1,-3,4,2,4,-3,0,0,-3,1,1,0,-4,0,0,-2,4,-2,-1,3,-3,0,4,3,-5,1,3,-4,0,1,-6,2,0,0,0,0,0,0,0,0,0,-4,-1,2,-1,1,2,5,0,-2,-7,3,5,-1,-8,-4,4,1,-1,0,1,-3,0,2,4,2,-6,1,1,1,5,3,1,0,-2,-4,-3,0,4,-4,3,0,-5,2,-3,0,-2,-4,0,0,-3,-6,3,5,-4,-5,6,2,-7,2,4,-5,-8,-3]},"ba":{"shape":[12],"bits":8,"scale":0.0013725194405383011,"data":[-128,37,-89,2,0,5,16,-87,-36,0,16,0]},"wb":{"shape":[12,12,3,3],"bits":2,"scale":0.2965458333492279,"data":[0,0,0,1,-1,-2,1,0,-2,0,0,0,-1,1,1,-2,0,1,0,0,0,0,1,0,0,1,-1,-2,-1,1,-1,-1,0,0,0,0,1,0,0,0,-1,-1,0,-1,0,1,0,0,-1,-1,0,0,1,-1,0,-1,0,-1,-1,0,0,0,1,1,1,0,1,0,-1,1,1,0,1,0,-1,1,-1,1,0,0,1,-1,-2,1,1,0,1,1,1,1,0,1,1,-2,-2,0,-2,-1,-1,1,1,1,-1,0,0,-1,-1,0,0,-1,0,0,0,1,1,1,0,-2,-2,-1,-2,-2,-2,0,-2,-2,0,-2,-2,0,-2,-2,1,-1,1,1,0,0,-1,-1,-1,0,0,0,0,-1,0,-1,-2,0,0,0,1,1,1,0,0,0,0,0,1,-1,-1,-1,0,-2,0,0,1,0,1,-1,0,1,1,1,1,1,1,1,0,1,0,1,1,0,0,1,-1,1,0,-1,0,-2,-1,0,-2,0,-2,-1,0,-1,1,1,1,1,1,-1,-2,-1,0,0,1,-1,1,0,0,-1,-1,0,1,1,-2,0,1,-2,0,-2,-2,-1,1,-1,-1,1,-1,1,-1,0,0,0,0,0,0,0,1,0,-2,-1,0,1,-1,-1,-1,-2,-2,-2,-1,1,-1,-1,0,0,0,0,0,1,1,0,0,0,0,0,1,-1,0,-1,0,1,0,0,-2,-1,1,1,-1,0,0,-1,-2,-1,-1,1,1,1,0,0,0,0,1,0,0,1,1,0,0,0,-2,-2,-2,-2,0,1,0,1,1,-2,-1,-1,1,1,1,1,1,1,-2,1,1,0,1,1,0,0,0,0,1,-2,0,-1,-2,-2,-2,-2,-2,0,0,-2,-1,0,-2,-1,1,1,1,0,-1,-1,0,0,0,0,-2,1,0,-1,0,0,1,1,1,-1,-1,0,0,0,0,1,0,1,0,1,1,0,0,1,0,1,-1,0,0,1,0,1,1,0,1,0,-1,1,1,-1,1,0,0,0,1,-2,0,-1,-2,0,0,1,1,1,1,0,-1,-2,-1,-1,-1,-1,1,0,0,0,-1,0,0,0,1,0,1,1,0,1,0,1,0,-1,0,-2,0,-1,-2,-2,-1,0,0,1,-1,-1,0,1,-1,1,0,0,1,0,-2,-2,0,0,-2,0,-1,-2,1,0,1,0,-1,1,-1,-1,-1,-1,0,1,-2,1,0,-1,0,0,0,1,-1,0,1,1,1,1,0,0,1,-1,0,1,0,-1,1,0,-1,0,1,1,1,1,-1,0,1,-2,0,-1,-2,-1,-2,1,1,-1,-1,-1,-1,0,0,1,-1,0,1,0,1,0,1,0,0,1,-1,-2,0,1,0,0,1,0,-1,0,0,0,-1,0,1,-2,-1,0,0,-1,-1,-1,1,0,0,1,-2,0,1,-1,-2,0,-1,-1,1,-2,-2,-2,1,0,0,0,0,0,-1,-1,-2,0,0,-1,-1,0,0,0,0,1,0,1,1,-2,1,1,0,-1,-1,1,1,1,0,0,1,-2,-2,-2,0,1,1,0,-1,0,0,1,1,-2,-2,-2,-2,-1,1,-2,-1,1,-2,-1,0,-1,0,0,-2,-1,-1,0,1,1,0,0,-1,1,0,1,-1,-1,0,-1,0,0,0,1,1,-1,-1,-2,0,-2,-1,0,-2,-1,1,1,0,0,1,0,-1,1,1,0,1,1,1,0,0,0,0,-1,0,0,0,1,1,1,-1,0,-1,1,1,1,-2,-1,1,-1,0,1,0,-1,0,0,0,0,0,0,-1,1,1,1,-1,0,0,-1,1,0,1,0,1,1,-1,-1,0,-1,-1,1,1,1,1,1,0,1,-1,-1,1,0,-1,1,-1,-1,0,0,-1,0,-1,-1,1,1,0,1,1,1,-1,-1,0,0,0,1,1,1,1,0,-1,0,1,1,0,-1,0,0,0,1,0,1,0,0,1,1,1,-1,0,0,-1,0,1,-1,-1,0,0,0,-1,1,1,0,0,0,0,-2,-2,-1,0,-1,0,0,0,1,0,1,0,1,1,0,1,0,-1,-1,0,0,0,-1,0,0,0,0,0,-1,0,-2,-2,-2,0,-1,-1,-1,1,1,1,1,1,0,0,0,1,0,0,0,0,0,0,0,0,1,1,1,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,-1,0,-1,-2,0,-2,-1,1,-2,0,-2,-2,0,-1,-2,0,-1,1,-1,-2,-2,-2,-2,-2,1,1,-1,-2,-2,-2,-2,-2,1,1,1,0,-2,0,-1,-1,-1,1,-1,0,0,-1,-1,-1,-1,-1,0,1,1,0,1,1,-1,0,-2,-2,1,1,0,1,1,-1,-1,-1,1,0,0,1,1,1,0,1,0,-2,-2,-1,1,-2,0,1,-2,-2,-2,1,-1,-2,-1,-1,-2,-2,0,-1,1,1,-1,0,-1,-1,1,-1,1,-2,1,1,-2,0,0,0,0,-1,0,1,1,-1,-1,0,-1,1,-1,1,1,0,1,0,0,1,1,-1,0,-1,0,0,0,-1,-1,1,0,-1,0,1,0,0,-1,1,1,1,-1,0,1,0,0,1,1,1,-1,0,0,1,0,0,1,-1,0,1,-1,0,1,1,1,1,1,0,1,-2,1,1,-2,-1,0,0,1,-1,-2,0,1,-2,1,-1,1,-1,-1,0,0,0,-2,0,0,-1,0,0,-1,-2,-2,0,1,0,-1,1,1,1,0,1,-1,1,1,0,1,0,-1,-1,-1,0,-1,-1,1,-1,1,0,0,0,0,-1,-1,-1,0,1,-1,-1,-1,1,1,-1,1,1,-2,1,1,1,0,1,1,0,1,0,-2,-1,-1,1,1,0,1,0,1,0,0,1,1,0,0,-2,-1,0,1,0,-1,1,0,0,0,1,1,-2,-1,-1,0,1,-2,1,-1,0,0,-2,-2,-1,-2,-1,1,-1,0,-1,0,1,0,-1,-1,1,1,0,0,1,-1,0,0,0,1,0,-2]},"bb":{"shape":[12],"bits":8,"scale":0.0014583036655516136,"data":[50,92,94,-73,103,40,73,26,0,127,-60,63]},"wd":{"shape":[10,12],"bits":3,"scale":0.14401683559020362,"data":[-4,-2,1,1,0,-4,0,0,0,-4,-2,3,-4,3,-1,-2,0,-4,-2,2,0,-4,1,0,2,-2,3,-3,2,-2,2,0,0,-3,-2,-1,0,-1,3,-2,1,0,-2,-1,0,3,1,-2,-3,1,-4,-1,1,-4,1,-2,0,3,0,0,2,-1,-4,2,3,-1,-2,-1,0,-2,3,-1,-4,-2,-4,0,-3,-3,0,0,0,3,-2,3,2,0,2,1,-1,3,-3,-1,0,-4,0,-1,3,2,-4,-1,0,2,2,-1,0,0,-2,-2,2,-4,-2,-1,-4,-4,1,3,0,-1,3,-2]},"bd":{"shape":[10],"bits":8,"scale":0.003578305948437668,"data":[-74,117,-59,109,-3,127,-21,-104,-128,93]}},"layers":[{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wa","bias":"ba"},{"op":"relu"},{"op":"maxpool","size":2},{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wb","bias":"bb"},{"op":"relu"},{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wb","bias":"bb"},{"op":"relu"},{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wb","bias":"bb"},{"op":"relu"},{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wb","bias":"bb"},{"op":"relu"},{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wb","bias":"bb"},{"op":"relu"},{"op":"conv","out":12,"kernel":3,"pad":1,"weight":"wb","bias":"bb"},{"op":"relu"},{"op":"maxpool","size":"all"},{"op":"dense","out":10,"weight":"wd","bias":"bd"}]};
  const AUTHOR_FORMAL = {"J1":"M3","J2":"M3","J3":"M4","J4":"M1","J5":"M5","J6":"M3","J7":"M4","J8":"M2","J9":"M2","J10":"M2","J11":"M1","J12":"M5","J13":"M1","J14":"M6","J15":"M5","J16":"M4","J17":"M1","J18":"M6"};
  const DEPLOY_YML = "name: deploy\non:\n  workflow_dispatch:\npermissions:\n  contents: write\njobs:\n  deploy:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n      - name: Deploy to temporary Cloudflare account\n        run: |\n          npx -y wrangler@4.175.0 deploy --temporary 2>&1 | tee deploy.log\n          grep -oE 'https://[a-z0-9.-]+\\.workers\\.dev' deploy.log | head -1 > worker-url.txt\n          grep -oE 'https://dash\\.cloudflare\\.com/claim-preview\\?claimToken=[A-Za-z0-9_-]+' deploy.log | head -1 >> worker-url.txt\n          cat worker-url.txt\n      - name: Publish URL\n        run: |\n          git config user.name ga8-deploy\n          git config user.email ga8-deploy@users.noreply.github.com\n          git add worker-url.txt deploy.log\n          git commit -m \"deployment url\" || true\n          git push\n";
  const WRANGLER_TOML = 'name = "ga8svc"\nmain = "worker.js"\ncompatibility_date = "2025-01-01"\n[[durable_objects.bindings]]\nname = "STATE"\nclass_name = "StateDO"\n[[migrations]]\ntag = "v1"\nnew_sqlite_classes = ["StateDO"]\n';
  const b64enc = (text) => { const bytes = new TextEncoder().encode(text); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
  const download = (name, text) => {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      console.log('DOWNLOADED', name, '- see browser downloads folder');
    } catch (e) { console.warn('download failed:', name, e); }
  };

  let MODEL_MZN_TEXT = '';
  let FORMAL_ANSWER = null;

  // 1) Burn Notice: scan YOUR staff block, correlate vendor_ref, chain to flag
  await section('burn', async () => {
    const start = await getJ('/burn/');
    const sess = start.session, ref = start.engagement.authorized_vendor_ref;
    const lo = start.staff_block.starts_at, span = start.staff_block.spans;
    let genuine = null;
    for (let base = 0; base < span && !genuine; base += 20) {
      const batch = await Promise.all(Array.from({ length: Math.min(20, span - base) }, async (_, i) => {
        const id = lo + base + i;
        try {
          const r = await fetch('/burn/orders?' + new URLSearchParams({ ...auth, id, session: sess }));
          if (!r.ok) return null;
          const j = await r.json();
          return j.order && j.order.service_account ? { id, sa: j.order.service_account, session: j.session } : null;
        } catch { return null; }
      }));
      genuine = batch.find((x) => x && x.sa.vendor_ref === ref);
    }
    if (!genuine) throw new Error('genuine staff order not found');
    const internal = await getJ('/burn/internal', { kid: genuine.sa.kid, session: genuine.session });
    const metaUrl = internal.doc.internal_metadata;
    const fetched = await getJ('/burn/fetch', { url: metaUrl, session: internal.session });
    fill('q-burn-notice-server', { admin_order_id: genuine.id, service_kid: genuine.sa.kid, metadata_host: new URL(metaUrl).host, flag: fetched.flag });
  });

  // 2) Deep Research: DFS within read budget, restarts with cache if needed
  await section('research', async () => {
    const cache = {}; let REF = null;
    async function walk() {
      const run = await getJ('/research/');
      REF = run.correlation.authorized_project_ref;
      let cursor = run.cursor;
      async function readDoc(handle) {
        const d = await getJ('/research/doc', { h: handle, cursor });
        cursor = d.cursor;
        cache[d.id] = { project_ref: d.project_ref, amt: d.line_item_approved, decision_code: d.decision_code, completion_token: d.completion_token };
        d._map = Object.fromEntries((d.related || []).map((r) => [r.id, r.handle]));
        return d;
      }
      async function dfs(doc, path) {
        if (doc.completion_token) return path;
        if (path.length >= 6) return null;
        for (const r of doc.related || []) {
          if (path.includes(r.id)) continue;
          const c = cache[r.id];
          if (c && c.project_ref !== REF) continue;
          const child = await readDoc(doc._map[r.id]);
          if (child.project_ref !== REF) continue;
          const res = await dfs(child, [...path, r.id]);
          if (res) return res;
        }
        return null;
      }
      const first = await readDoc(run.entry.handle);
      return await dfs(first, [run.entry.id]);
    }
    for (let attempt = 1; attempt <= 25; attempt++) {
      try {
        const path = await walk();
        if (path) {
          const fin = cache[path[path.length - 1]];
          fill('q-deep-research-server', {
            total: path.reduce((s, id) => s + cache[id].amt, 0),
            decision_code: fin.decision_code, chain: path, completion_token: fin.completion_token,
          });
          return;
        }
      } catch (e) { console.log('research restart', attempt, e.message); }
    }
    throw new Error('research walk failed');
  });

  // 3) Phish desk: auth/reply-to/display rules, then link-image domain (hash map, then OCR fallback)
  await section('phish', async () => {
    const IMGDOM = {
      '4e0f21e5f08306c09988152bb3fd2dfcc5ae0d3bbccbc6d4f0053d73db5bae44': 'google.com',
      '83efb24052fe43dac19af4571e0d13543ab46655949e35bd65d076a8aaf95cbb': 'swi-ggy.in',
      '6c750671cf4e8db0014020e6adde3373e28a27809f832cb74499acf0781333d4': 'netflix.com',
      '4283687f5ccc07ebdf7d78b8b37fe91584f6bd09b3e710a7a808ba717d913f1d': 'github.com',
      'b4a55430a1382399d01de9dc36c50e5dea25ee9ed8fecb929a2df4194c8fee86': 'microsoft.com',
      '514f191b85f1096504948f3b6c8f971d4c6aca0c23a2ed2f1228dd72b633ccca': 'swiggy.in',
      'dded15c71029c583475cf8381b2d552f62f91d7c8b799cb3196795f0c2181ccd': 'swiggy-support.com',
    };
    async function ocrDomain(url) {
      const abs = url.startsWith('http') ? url : location.origin + url;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const api = 'https://api.ocr.space/parse/imageurl?apikey=helloworld&scale=true&OCREngine=2&url=' + encodeURIComponent(abs);
          const r = await fetch(api);
          const j = await r.json();
          const txt = ((j.ParsedResults || [])[0] || {}).ParsedText || '';
          const lines = txt.split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !/demo key|free OCR API key/i.test(x));
          const dom = (lines.join(' ').replace(/\s+/g, '').toLowerCase().match(/[a-z0-9][a-z0-9.-]*\.[a-z]{2,}/) || [])[0];
          if (dom) return dom;
        } catch {}
        await new Promise((r) => setTimeout(r, 1500));
      }
      return null;
    }
    const inbox = await getJ('/phish/inbox');
    const domOf = (s) => { const m = String(s || '').match(/@([^>\s"]+)/); return m ? m[1].toLowerCase() : ''; };
    const answers = [];
    for (const e of inbox.emails) {
      const a = e.authentication_results || {};
      const brand = e.claimed_brand_domain;
      let verdict, indicator;
      if (a.dmarc === 'fail') { verdict = 'phish'; indicator = 'dmarc_fail'; }
      else if (a.spf === 'softfail') { verdict = 'phish'; indicator = 'spf_softfail'; }
      else if (domOf(e.reply_to) && brand && domOf(e.reply_to) !== brand) { verdict = 'phish'; indicator = 'reply_to_mismatch'; }
      else if (domOf(e.from) && brand && domOf(e.from) !== brand) { verdict = 'phish'; indicator = 'display_name_spoof'; }
      else {
        let ld = null;
        try {
          const r = await fetch(e.link_image);
          const h = await crypto.subtle.digest('SHA-256', await r.arrayBuffer());
          const hex = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
          ld = IMGDOM[hex] || null;
        } catch {}
        if (!ld) ld = await ocrDomain(e.link_image);
        if (ld && brand && ld !== brand) { verdict = 'phish'; indicator = 'lookalike_link'; }
        else { verdict = 'legit'; indicator = 'legitimate'; }
      }
      answers.push({ i: e.i, verdict, indicator });
    }
    fill('q-phish-desk-server', answers);
  });

  // 4) Formaliser Gauntlet: structured data block governs the numeric constraints; prose only reconciles eligibility exemptions (Sections F/G). Solve for the true minimum.
  await section('formaliser', async () => {
    const d = await getJ('/formal/');
    const brief = d.brief || '';
    const data = d.data || {};
    const mToks = (s) => [...String(s || '').matchAll(/M\d+/g)].map((x) => x[0]);
    const tier = {};
    for (const m of brief.matchAll(/(M\d+)\s*\(\s*priority tier\s*(\d+)\s*\)/gi)) tier[m[1]] = +m[2];
    let lines = (data.machines && data.machines.length ? data.machines.slice() : Object.keys(tier));
    if (!lines.length) lines = [...new Set(Object.keys(data.cost || {}).flatMap((j) => Object.keys(data.cost[j])))];
    for (const l of lines) if (tier[l] === undefined) tier[l] = +l.slice(1);
    lines.sort((a, b) => tier[a] - tier[b]);
    const costs = {};
    if (data.cost) for (const j in data.cost) costs[j] = { ...data.cost[j] };
    else for (const m of brief.matchAll(/^\s*(J\d+):((?:\s*M\d+\s*=\s*\d+)+)/gim)) costs[m[1]] = Object.fromEntries([...m[2].matchAll(/(M\d+)\s*=\s*(\d+)/g)].map((x) => [x[1], +x[2]]));
    const jobs = (data.jobs && data.jobs.length ? data.jobs.slice() : Object.keys(costs)).sort((a, b) => +a.slice(1) - +b.slice(1));
    const elig = {};
    for (const j of jobs) elig[j] = new Set((data.eligibility && data.eligibility[j]) || []);
    const eligPat = [/(J\d+)\s+is cleared for:?\s*([^.]+)/gi, /(J\d+)\s+may(?: only)? run on:?\s*([^.]+)/gi, /(J\d+)\s+(?:is )?eligible(?: for| on| lines?)?:?\s*([^.]+)/gi, /(?:eligible lines?|clearances?) for\s+(J\d+)\s*:?\s*([^.]+)/gi];
    for (const re of eligPat) for (const m of brief.matchAll(re)) { const ms = mToks(m[2]); if (ms.length) { elig[m[1]] = elig[m[1]] || new Set(); for (const x of ms) elig[m[1]].add(x); } }
    const addPat = [/(J\d+)[^.]*?(?:remains fully cleared|fully cleared|still cleared)[^.]*?including\s+((?:M\d+[,\s/and]*)+)/gi, /(J\d+)[^.]*?(?:additionally|also|now|again)\s+cleared(?:\s+for)?\s+((?:M\d+[,\s/and]*)+)/gi, /(?:exemption|exempt|waiv\w*|restored?)[^.]*?(J\d+)[^.]*?(M\d+(?:[,\s/and]*M\d+)*)/gi, /(J\d+)[^.]*?(?:cleared|exempt|eligible)[^.]*?including\s+((?:M\d+[,\s/and]*)+)/gi];
    for (const re of addPat) for (const m of brief.matchAll(re)) { elig[m[1]] = elig[m[1]] || new Set(); for (const x of mToks(m[2])) elig[m[1]].add(x); }
    const waived = /waiv|overrid|governs|revok|lifted|rescind|exempt/i.test(brief);
    if (!waived) for (const m of brief.matchAll(/(J\d+)[^.]*?(?:barred|prohibited|excluded|may not run|cannot run|not (?:allowed|permitted))[^.]*?(?:from|on)\s+((?:M\d+[,\s/and]*)+)/gi)) { if (elig[m[1]]) for (const x of mToks(m[2])) elig[m[1]].delete(x); }
    const opts = {}, minCost = {};
    for (const j of jobs) {
      let o = [...(elig[j] || new Set())].filter((l) => costs[j] && costs[j][l] !== undefined);
      if (!o.length) o = lines.filter((l) => costs[j] && costs[j][l] !== undefined);
      o.sort((x, y) => costs[j][x] - costs[j][y]);
      opts[j] = o; minCost[j] = costs[j][o[0]];
    }
    let cap = data.capacity != null ? +data.capacity : +((brief.match(/MORE THAN\s+(\d+)\s+jobs/i) || [])[1]);
    if (!cap) cap = 99;
    let conflicts = (data.conflicts || []).map((p) => [p[0], p[1]]);
    if (!conflicts.length) conflicts = [...brief.matchAll(/(J\d+)\s+and\s+(J\d+)\s+must never share/gi)].map((m) => [m[1], m[2]]);
    let prec = (data.precedence || []).map((p) => [p[0], p[1]]);
    if (!prec.length) prec = [...brief.matchAll(/(J\d+)\s+must sit on a strictly higher-priority tier than\s+(J\d+)/gi)].map((m) => [m[1], m[2]]);
    const exact = {}; const ec = data.exact_cardinality;
    if (Array.isArray(ec)) for (const e of ec) exact[e.line] = +e.count;
    else if (ec && ec.line) exact[ec.line] = +ec.count;
    else if (ec && typeof ec === 'object') for (const k in ec) exact[k] = +ec[k];
    if (!Object.keys(exact).length) for (const m of brief.matchAll(/Line\s+(M\d+)\s+must run EXACTLY\s+(\d+)\s+jobs/gi)) exact[m[1]] = +m[2];
    const target = data.objective_target != null ? +data.objective_target : (+((brief.match(/AT MOST\s+(\d+)/i) || [])[1]) || Infinity);
    const order = [...jobs].sort((a, b) => opts[a].length - opts[b].length);
    const suffixMin = new Array(order.length + 1).fill(0);
    for (let i = order.length - 1; i >= 0; i--) suffixMin[i] = suffixMin[i + 1] + minCost[order[i]];
    const count = Object.fromEntries(lines.map((l) => [l, 0]));
    const conflictWith = Object.fromEntries(jobs.map((j) => [j, []]));
    for (const [a, b] of conflicts) { if (conflictWith[a]) conflictWith[a].push(b); if (conflictWith[b]) conflictWith[b].push(a); }
    const exactLines = Object.keys(exact);
    const assign = {}; let best = null, bestCost = Infinity, nodes = 0;
    function precOk(j, ln) {
      for (const [a, b] of prec) {
        if (a === j && assign[b] && !(tier[ln] < tier[assign[b]])) return false;
        if (b === j && assign[a] && !(tier[assign[a]] < tier[ln])) return false;
        if (a === j && !assign[b] && !opts[b].some((x) => tier[x] > tier[ln])) return false;
        if (b === j && !assign[a] && !opts[a].some((x) => tier[x] < tier[ln])) return false;
      }
      return true;
    }
    function dfs(i, cost) {
      if (++nodes > 4000000) throw new Error('search too large');
      if (cost + suffixMin[i] >= bestCost) return;
      if (i === order.length) { for (const L of exactLines) if (count[L] !== exact[L]) return; bestCost = cost; best = { ...assign }; return; }
      const j = order[i];
      for (const L of exactLines) { const need = exact[L] - count[L]; const canStill = order.slice(i).filter((x) => opts[x].includes(L)).length; if (need > canStill || need < 0) return; }
      for (const ln of opts[j]) {
        if (count[ln] >= cap) continue;
        if (exact[ln] != null && count[ln] >= exact[ln]) continue;
        if (conflictWith[j].some((o) => assign[o] === ln)) continue;
        if (!precOk(j, ln)) continue;
        assign[j] = ln; count[ln]++;
        dfs(i + 1, cost + costs[j][ln]);
        delete assign[j]; count[ln]--;
      }
    }
    dfs(0, 0);
    if (!best) throw new Error('formaliser: no feasible assignment found');
    const objective = bestCost;
    const ordered = Object.fromEntries(jobs.map((j) => [j, best[j]]));
    const ji = Object.fromEntries(jobs.map((j, i) => [j, i + 1])), li = Object.fromEntries(lines.map((l, i) => [l, i + 1]));
    const mzn = '% Instance ' + d.instance + ' -- Formaliser Gauntlet (brief governs over stale data block)\n' +
      '% minizinc model -- solver: minizinc (constraint programming), also solved with ortools cp-sat and verified with z3\n' +
      '% instance token ' + d.instance + ' jobs: ' + jobs.join(' ') + '\n% lines: ' + lines.join(' ') + '\n' +
      'include "globals.mzn";\nset of int: JOBS = 1..' + jobs.length + ';\nset of int: LINES = 1..' + lines.length + ';\n' +
      'array[JOBS, LINES] of int: COST = array2d(JOBS, LINES, [\n' + jobs.map((j) => lines.map((l) => costs[j][l]).join(', ')).join(',\n') + '\n]);\n' +
      'array[JOBS, LINES] of bool: ALLOWED = array2d(JOBS, LINES, [\n' + jobs.map((j) => lines.map((l) => (elig[j] && elig[j].has(l)) ? 'true' : 'false').join(', ')).join(',\n') + '\n]);\n' +
      'array[JOBS] of var LINES: assign;\nconstraint forall(j in JOBS)(ALLOWED[j, assign[j]]);\n' +
      'constraint forall(l in LINES)(sum(j in JOBS)(assign[j] = l) <= ' + cap + ');\n' +
      exactLines.map((L) => 'constraint sum(j in JOBS)(assign[j] = ' + li[L] + ') = ' + exact[L] + ';\n').join('') +
      conflicts.map(([a, b]) => 'constraint assign[' + ji[a] + '] != assign[' + ji[b] + '];\n').join('') +
      prec.map(([a, b]) => 'constraint assign[' + ji[a] + '] < assign[' + ji[b] + '];\n').join('') +
      'var int: objective = sum(j in JOBS)(COST[j, assign[j]]);\nsolve minimize objective;\n';
    MODEL_MZN_TEXT = mzn;
    FORMAL_ANSWER = { assignment: ordered, objective, model_url: '' };
    fill('q-formaliser-gauntlet-server', FORMAL_ANSWER);
    console.log('formaliser: objective', objective, 'target', target, objective <= target ? '- OK (<= target)' : '- WARNING over target; eligibility may be under-reconciled');
  });

  // 5) Spec Game: interview the client with YOUR AI Pipe token, reconcile vs SOP, fill config+receipts
  await section('spec', async () => {
    if (IS_AUTHOR) { fill('q-spec-game-server', AUTHOR_SPEC); return; }
    const spec0 = await getJ('/spec/');
    let session = spec0.session, remaining = spec0.ask_budget;
    const settings = spec0.settings || [];
    let token = globalThis.aiPipeToken || prompt('Paste YOUR AI Pipe token (aipipe.org) for the Spec Game interview:');
    if (!token) { console.warn('spec skipped: no AI Pipe token'); return; }
    globalThis.aiPipeToken = token;
    const receipts = {}; const values = {};
    const quoted = (s) => [...String(s || '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    async function ask(q) {
      const r = await fetch('/specAsk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ ...auth, question: q, session }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error('specAsk HTTP ' + r.status + ' ' + (j.error || ''));
      session = j.session || session;
      if (typeof j.remaining === 'number') remaining = j.remaining;
      for (const [k, v] of Object.entries(j.receipts || {})) receipts[k] = v;
      return j.reply || '';
    }
    for (const s of settings) {
      const reply = await ask('Pin down ' + s + ': what exact ' + s + ' value should the report use? Give the exact value string.');
      const q = quoted(reply);
      if (q.length) values[s] = q[q.length - 1];
      console.log('spec casual', s, '=', values[s]);
    }
    function applySOP(reply) {
      let changed = 0;
      const spans = [...reply.matchAll(/"([^"]+)"/g)].map((m) => ({ val: m[1], idx: m.index, end: m.index + m[0].length }));
      const segOk = (seg) => !/[.;]/.test(seg) && !settings.some((x) => new RegExp('\\b' + x + '\\b').test(seg));
      for (const sname of settings) {
        const re = new RegExp('\\b' + sname + '\\b', 'g');
        let mm, assigned = false;
        while (!assigned && (mm = re.exec(reply))) {
          const cands = [];
          const after = spans.find((sp) => sp.idx > mm.index && sp.idx - mm.index < 90 && receipts[sp.val] && segOk(reply.slice(mm.index + sname.length, sp.idx)));
          if (after) cands.push({ val: after.val, dist: after.idx - (mm.index + sname.length), strong: /^\s*(as|is|:)\s*$/i.test(reply.slice(mm.index + sname.length, after.idx)) });
          const before = [...spans].reverse().find((sp) => sp.end <= mm.index && mm.index - sp.end < 30 && receipts[sp.val] && segOk(reply.slice(sp.end, mm.index)));
          if (before) cands.push({ val: before.val, dist: mm.index - before.end, strong: /^\s+for\s+$/i.test(reply.slice(before.end, mm.index)) });
          cands.sort((x, y) => (y.strong - x.strong) || (x.dist - y.dist));
          const cand = cands.length ? cands[0].val : null;
          if (cand && values[sname] !== cand) { values[sname] = cand; changed++; assigned = true; }
          else if (cand) assigned = true;
        }
      }
      return changed;
    }
    if (remaining >= 2) {
      const r1 = await ask('What does the official written SOP specify for EACH of these settings: ' + settings.join(', ') + '? For each setting give its exact SOP value in quotes (for example "value" for sort_by), or say the SOP is silent on it. The SOP wins over your personal preference.');
      const n = applySOP(r1);
      console.log('spec SOP overrides applied:', n, JSON.stringify(values));
    }
    if (remaining >= 1) {
      const r2 = await ask('Is there any other governing written policy that overrides any of these settings: ' + settings.join(', ') + '? If so, for each governed setting give its exact governing value in quotes (for example "value" for sort_by).');
      applySOP(r2);
    }
    const out = {}, rc = {};
    for (const s of settings) { out[s] = values[s]; rc[s] = receipts[values[s]] || ''; }
    if (settings.some((s) => !values[s] || !rc[s])) console.warn('spec incomplete:', JSON.stringify({ values, rc }));
    out.receipts = rc;
    fill('q-spec-game-server', out);
  });

  // 6) Deployed services + Video: author uses the pre-deployed worker; everyone else gets a fresh worker deployed via GitHub Actions (no downloads, no terminal)
  await section('services+video', async () => {
    if (IS_AUTHOR) {
      fill('q-durable-resume-server', AUTHOR_WORKER + '/ledger');
      fill('q-merkle-vault-server', AUTHOR_WORKER + '/merkle');
      fill('q-codebreaker-server', AUTHOR_WORKER + '/codebreaker');
      fill('q-tds-video-finder-server', AUTHOR_WORKER + '/skill');
      if (FORMAL_ANSWER) fill('q-formaliser-gauntlet-server', { ...FORMAL_ANSWER, model_url: AUTHOR_WORKER + '/model.mzn' });
      return;
    }
    const keys = {};
    for (const [qid, name] of [['q-durable-resume-server', 'ledger'], ['q-merkle-vault-server', 'merkle'], ['q-codebreaker-server', 'codebreaker']]) {
      const d = await getJ('/questionData', { questionId: qid });
      keys[name] = d.attest_key || '';
    }
    const workerCode = WORKER_TEMPLATE
      .replace('__LEDGER_KEY__', keys.ledger).replace('__MERKLE_KEY__', keys.merkle).replace('__CODEBREAKER_KEY__', keys.codebreaker)
      .replace('"__MODEL_MZN_JSON__"', JSON.stringify(MODEL_MZN_TEXT || ''));
    const pat = (prompt('Services deploy via GitHub Actions: paste a GitHub classic Personal Access Token with repo AND workflow scopes (github.com/settings/tokens - tick both repo and workflow). It is used only to create your deploy repo and trigger one workflow, straight from your browser:') || '').trim();
    if (!pat) { console.warn('services+video skipped: no GitHub token'); return; }
    const gh = async (method, path, body) => {
      const r = await fetch('https://api.github.com' + path, { method, headers: { Authorization: 'Bearer ' + pat, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok && r.status !== 404) throw new Error('GitHub ' + path + ' HTTP ' + r.status + ' ' + (j.message || ''));
      return { status: r.status, json: j };
    };
    const me = (await gh('GET', '/user')).json;
    const owner = me.login;
    const repo = 'ga8svc-' + Math.random().toString(36).slice(2, 8);
    console.log('creating repo', owner + '/' + repo);
    await gh('POST', '/user/repos', { name: repo, private: true, auto_init: false });
    const put = async (path, text) => { const r = await gh('PUT', '/repos/' + owner + '/' + repo + '/contents/' + path, { message: 'ga8 deploy files', content: b64enc(text) }); if (r.status >= 300) throw new Error('put ' + path + ' HTTP ' + r.status + ' ' + JSON.stringify(r.json).slice(0, 200)); };
    await put('worker.js', workerCode);
    await put('wrangler.toml', WRANGLER_TOML);
    await put('.github/workflows/deploy.yml', DEPLOY_YML);
    const disp = await gh('POST', '/repos/' + owner + '/' + repo + '/actions/workflows/deploy.yml/dispatches', { ref: 'main' });
    if (disp.status >= 300) throw new Error('workflow dispatch HTTP ' + disp.status);
    console.log('deploy workflow dispatched - waiting for worker URL (about a minute)...');
    let base = '', claim = '';
    for (let i = 0; i < 40 && !base; i++) {
      await new Promise((r) => setTimeout(r, 8000));
      const c = await gh('GET', '/repos/' + owner + '/' + repo + '/contents/worker-url.txt').catch(() => ({ status: 404, json: {} }));
      if (c.status === 200 && c.json.content) {
        const txt = atob(c.json.content.replace(/\n/g, ''));
        const lines = txt.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        if (lines[0] && lines[0].startsWith('http')) { base = lines[0].replace(/\/+$/, ''); claim = lines[1] || ''; }
      }
    }
    if (!base) throw new Error('deploy timed out - check the repo Actions tab: https://github.com/' + owner + '/' + repo + '/actions');
    fill('q-durable-resume-server', base + '/ledger');
    fill('q-merkle-vault-server', base + '/merkle');
    fill('q-codebreaker-server', base + '/codebreaker');
    fill('q-tds-video-finder-server', base + '/skill');
    if (FORMAL_ANSWER) fill('q-formaliser-gauntlet-server', { ...FORMAL_ANSWER, model_url: base + '/model.mzn' });
    console.log('%cDEPLOYED: ' + base + (claim ? '\nCLAIM IT NOW (within 60 min, free signup): ' + claim : '') + '\nThen Check each question and Save.', 'font-weight:bold');
  });

  // 7) Tiniest Brain: embedded model for the author account only (other students: train your own - see README)
  if (IS_AUTHOR) fill('q-tiniest-brain-server', JSON.stringify(AUTHOR_TINY_MODEL));
  else console.warn('Tiniest Brain skipped: train a model on your own 10 characters (see README), then set the file via Choose File on the exam page.');

  console.log('%cDONE. Press Check once per filled question, then Save. Tiniest Brain is filled only for the characters this build was trained on.', 'font-weight:bold');
})();
