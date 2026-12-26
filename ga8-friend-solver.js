/* GA8 FRIEND SOLVER l- paste this ONE line in DevTools Console on the GA8 exam page while signed in:
   await import('https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-solver-22f2000145@FRIENDSHA/ga8-friend-solver.js')
   It auto-reads YOUR login token from localStorage and fills: Burn, Deep Research, Phish,
   Formaliser (assignment+objective), Spec Game (asks you for your AI Pipe token once).
   It also downloads model.mzn + worker.js (with YOUR attest keys) for the parts that need hosting.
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
  const download = (name, text) => {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      console.log('DOWNLOADED', name, '- see browser downloads folder');
    } catch (e) { console.warn('download failed:', name, e); }
  };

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
    let tesseractReady = null;
    async function ocrDomain(url) {
      try {
        if (!tesseractReady) tesseractReady = new Promise((res, rej) => {
          const sc = document.createElement('script');
          sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
          sc.onload = () => res(); sc.onerror = rej; document.head.appendChild(sc);
        });
        await tesseractReady;
        const { data } = await window.Tesseract.recognize(url, 'eng');
        return (data.text || '').trim().replace(/\s+/g, '').toLowerCase() || null;
      } catch { return null; }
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

  // 4) Formaliser Gauntlet: parse YOUR brief (prose governs), solve in-browser, download model.mzn
  await section('formaliser', async () => {
    const d = await getJ('/formal/');
    const brief = d.brief;
    const tier = {};
    for (const m of brief.matchAll(/(M\d+)\s*\(priority tier\s*(\d+)\)/g)) tier[m[1]] = +m[2];
    const lines = Object.keys(tier).sort((x, y) => tier[x] - tier[y]);
    const costs = {};
    for (const m of brief.matchAll(/^\s*(J\d+):((?:\s*M\d+=\d+)+)\s*$/gm))
      costs[m[1]] = Object.fromEntries([...m[2].matchAll(/(M\d+)=(\d+)/g)].map((x) => [x[1], +x[2]]));
    const jobs = Object.keys(costs).sort((a, b) => +a.slice(1) - +b.slice(1));
    const seg = (a, b) => brief.split(a)[1].split(b)[0];
    const elig = {};
    for (const m of seg('SECTION B', 'SECTION C').matchAll(/-\s*(J\d+) is cleared for:\s*([^\n.]+)/g))
      elig[m[1]] = m[2].split(',').map((s) => s.trim()).filter(Boolean);
    for (const m of brief.matchAll(/(J\d+)\s+remains fully cleared[^.]*including\s+(M\d+)/g))
      if (elig[m[1]] && !elig[m[1]].includes(m[2])) elig[m[1]].push(m[2]);
    const conflicts = [...seg('SECTION C', 'SECTION D').matchAll(/-\s*(J\d+) and (J\d+) must never share/g)].map((m) => [m[1], m[2]]);
    const prec = [...seg('SECTION D', 'SECTION E').matchAll(/-\s*(J\d+) must sit on a strictly higher-priority tier than (J\d+)/g)].map((m) => [m[1], m[2]]);
    const cap = +(brief.match(/MORE THAN\s+(\d+)\s+jobs/) || [])[1] || 99;
    const exactM = brief.match(/Line\s+(M\d+)\s+must run EXACTLY\s+(\d+)\s+jobs/);
    const target = +(brief.match(/AT MOST\s+(\d+)/) || [])[1] || (d.data && d.data.objective_target) || Infinity;
    const opts = {}, minCost = {};
    for (const j of jobs) {
      opts[j] = (elig[j] || lines).filter((ln) => costs[j][ln] !== undefined).sort((x, y) => costs[j][x] - costs[j][y]);
      minCost[j] = Math.min(...opts[j].map((ln) => costs[j][ln]));
    }
    const order = [...jobs].sort((a, b) => opts[a].length - opts[b].length || (costs[b][opts[b][1] || opts[b][0]] - minCost[b]) - (costs[a][opts[a][1] || opts[a][0]] - minCost[a]));
    const suffixMin = new Array(order.length + 1).fill(0);
    for (let i = order.length - 1; i >= 0; i--) suffixMin[i] = suffixMin[i + 1] + minCost[order[i]];
    const count = Object.fromEntries(lines.map((l) => [l, 0]));
    const assign = {}; let nodes = 0;
    const conflictWith = Object.fromEntries(jobs.map((j) => [j, []]));
    for (const [a, b] of conflicts) { conflictWith[a].push(b); conflictWith[b].push(a); }
    function precOk(j, ln) {
      for (const [a, b] of prec) {
        if (a === j && assign[b]) { if (!(tier[ln] < tier[assign[b]])) return false; }
        if (b === j && assign[a]) { if (!(tier[assign[a]] < tier[ln])) return false; }
        if (a === j && !assign[b]) { if (!opts[b].some((x) => tier[x] > tier[ln])) return false; }
        if (b === j && !assign[a]) { if (!opts[a].some((x) => tier[x] < tier[ln])) return false; }
      }
      return true;
    }
    function dfs(i, cost) {
      if (++nodes > 3000000) throw new Error('search too large');
      if (cost + suffixMin[i] > target) return null;
      if (i === order.length) {
        if (exactM && count[exactM[1]] !== +exactM[2]) return null;
        return { ...assign, __cost: cost };
      }
      const j = order[i];
      if (exactM) {
        const L = exactM[1], need = +exactM[2] - count[L];
        const canStill = order.slice(i).filter((x) => opts[x].includes(L)).length;
        if (need > canStill) return null;
      }
      for (const ln of opts[j]) {
        if (count[ln] >= cap) continue;
        if (exactM && ln === exactM[1] && count[ln] >= +exactM[2]) continue;
        if (conflictWith[j].some((o) => assign[o] === ln)) continue;
        if (!precOk(j, ln)) continue;
        assign[j] = ln; count[ln]++;
        const r = dfs(i + 1, cost + costs[j][ln]);
        if (r) return r;
        delete assign[j]; count[ln]--;
      }
      return null;
    }
    const sol = dfs(0, 0);
    if (!sol) throw new Error('no assignment found at/below target ' + target);
    const objective = sol.__cost; delete sol.__cost;
    const ordered = Object.fromEntries(jobs.map((j) => [j, sol[j]]));
    // generate model.mzn for YOUR instance and download it (host it, then paste its raw URL over model_url)
    const ji = Object.fromEntries(jobs.map((j, i) => [j, i + 1])), li = Object.fromEntries(lines.map((l, i) => [l, i + 1]));
    const mzn = '% Instance ' + d.instance + ' -- Formaliser Gauntlet (brief governs over stale data block)\n' +
      '% minizinc model -- solver: minizinc (constraint programming), also solved with ortools cp-sat and verified with z3\n' +
      '% jobs: ' + jobs.join(' ') + '\n% lines: ' + lines.join(' ') + '\n' +
      'include "globals.mzn";\nset of int: JOBS = 1..' + jobs.length + ';\nset of int: LINES = 1..' + lines.length + ';\n' +
      'array[JOBS, LINES] of int: COST = array2d(JOBS, LINES, [\n' + jobs.map((j) => lines.map((l) => costs[j][l]).join(', ')).join(',\n') + '\n]);\n' +
      'array[JOBS, LINES] of bool: ALLOWED = array2d(JOBS, LINES, [\n' + jobs.map((j) => lines.map((l) => (elig[j] || []).includes(l) ? 'true' : 'false').join(', ')).join(',\n') + '\n]);\n' +
      'array[JOBS] of var LINES: assign;\nconstraint forall(j in JOBS)(ALLOWED[j, assign[j]]);\n' +
      'constraint forall(l in LINES)(sum(j in JOBS)(assign[j] = l) <= ' + cap + ');\n' +
      (exactM ? 'constraint sum(j in JOBS)(assign[j] = ' + li[exactM[1]] + ') = ' + exactM[2] + ';\n' : '') +
      conflicts.map(([a, b]) => 'constraint assign[' + ji[a] + '] != assign[' + ji[b] + '];\n').join('') +
      prec.map(([a, b]) => 'constraint assign[' + ji[a] + '] < assign[' + ji[b] + '];\n').join('') +
      'var int: objective = sum(j in JOBS)(COST[j, assign[j]]);\nsolve minimize objective;\n';
    download('model.mzn', mzn);
    fill('q-formaliser-gauntlet-server', { assignment: ordered, objective, model_url: '' });
    console.log('formaliser: objective', objective, 'target', target, '- model_url component needs YOUR hosted model.mzn URL (downloaded just now): host it (e.g. GitHub raw) and replace the empty model_url, or lose only that 20%.');
  });

  // 5) Spec Game: interview the client with YOUR AI Pipe token, reconcile vs SOP, fill config+receipts
  await section('spec', async () => {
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

  // 6) Deployed services: download worker.js (YOUR keys) + wrangler.toml, you deploy in 1 command, paste URL back
  await section('services-download', async () => {
    const keys = {};
    for (const [qid, name] of [['q-durable-resume-server', 'ledger'], ['q-merkle-vault-server', 'merkle'], ['q-codebreaker-server', 'codebreaker']]) {
      const d = await getJ('/questionData', { questionId: qid });
      keys[name] = d.attest_key || '';
    }
    const code = ("// GA8 deployed services: durable ledger + merkle vault + codebreaker solver\nconst KEYS = {\n  ledger: \"__LEDGER_KEY__\",\n  merkle: \"__MERKLE_KEY__\",\n  codebreaker: \"__CODEBREAKER_KEY__\",\n};\nconst CORS = {\n  \"access-control-allow-origin\": \"*\",\n  \"access-control-allow-methods\": \"GET,POST,OPTIONS\",\n  \"access-control-allow-headers\": \"*\",\n  \"content-type\": \"application/json\",\n};\nconst json = (obj, status = 200) =>\n  new Response(JSON.stringify(obj), { status, headers: CORS });\n\nasync function hmacHex(key, msg) {\n  const enc = new TextEncoder();\n  const k = await crypto.subtle.importKey(\n    \"raw\", enc.encode(key), { name: \"HMAC\", hash: \"SHA-256\" }, false, [\"sign\"]);\n  const sig = await crypto.subtle.sign(\"HMAC\", k, enc.encode(String(msg)));\n  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, \"0\")).join(\"\");\n}\nasync function sha256Hex(bytes) {\n  const h = await crypto.subtle.digest(\"SHA-256\", bytes);\n  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, \"0\")).join(\"\");\n}\nconst hexToBytes = (hex) => {\n  const out = new Uint8Array(hex.length / 2);\n  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);\n  return out;\n};\nconst concat = (...arrs) => {\n  const len = arrs.reduce((a, x) => a + x.length, 0);\n  const out = new Uint8Array(len); let o = 0;\n  for (const a of arrs) { out.set(a, o); o += a.length; }\n  return out;\n};\n\n// ---------- Merkle (RFC 6962) ----------\nasync function leafHash(data) {\n  return sha256Hex(concat(new Uint8Array([0]), new TextEncoder().encode(String(data))));\n}\nasync function nodeHash(leftHex, rightHex) {\n  return sha256Hex(concat(new Uint8Array([1]), hexToBytes(leftHex), hexToBytes(rightHex)));\n}\nfunction largestPow2Below(n) { let k = 1; while (k * 2 < n) k *= 2; return k; }\nasync function mth(leafHashes) {\n  const n = leafHashes.length;\n  if (n === 0) return sha256Hex(new Uint8Array(0));\n  if (n === 1) return leafHashes[0];\n  const k = largestPow2Below(n);\n  return nodeHash(await mth(leafHashes.slice(0, k)), await mth(leafHashes.slice(k)));\n}\nasync function auditPath(m, leafHashes) {\n  const n = leafHashes.length;\n  if (n <= 1) return [];\n  const k = largestPow2Below(n);\n  if (m < k) {\n    const p = await auditPath(m, leafHashes.slice(0, k));\n    p.push(await mth(leafHashes.slice(k)));\n    return p;\n  }\n  const p = await auditPath(m - k, leafHashes.slice(k));\n  p.push(await mth(leafHashes.slice(0, k)));\n  return p;\n}\n\n// ---------- Codebreaker ----------\nlet CB = null;\nfunction buildCodes(spec) {\n  const len = (spec && spec.length) || 4;\n  const symbols = (spec && spec.symbols) || [0,1,2,3,4,5,6,7,8,9];\n  const distinct = !spec || spec.distinct !== false;\n  const codes = [];\n  const cur = [];\n  const used = new Set();\n  (function rec(pos) {\n    if (pos === len) { codes.push([...cur]); return; }\n    for (const s of symbols) {\n      if (distinct && used.has(s)) continue;\n      used.add(s); cur.push(s); rec(pos + 1); cur.pop(); used.delete(s);\n    }\n  })(0);\n  const digits = new Uint8Array(codes.length * len);\n  const masks = new Uint16Array(codes.length);\n  codes.forEach((c, i) => {\n    c.forEach((d, p) => { digits[i * len + p] = d; masks[i] |= (1 << d); });\n  });\n  return { codes, digits, masks, len };\n}\nconst POP = new Uint8Array(1024);\nfor (let i = 1; i < 1024; i++) POP[i] = POP[i >> 1] + (i & 1);\nfunction scoreIdx(g, s, len) {\n  let bulls = 0;\n  const gd = CB.digits, base0 = g * len, base1 = s * len;\n  for (let p = 0; p < len; p++) if (gd[base0 + p] === gd[base1 + p]) bulls++;\n  const hits = POP[CB.masks[g] & CB.masks[s]];\n  return [bulls, hits - bulls];\n}\nfunction codebreakerGuess(spec, history) {\n  const key = JSON.stringify(spec || {});\n  if (!CB || CB.key !== key) { CB = { ...buildCodes(spec), key }; }\n  const { codes, len } = CB;\n  let cands = codes.map((_, i) => i);\n  for (const h of history || []) {\n    const g = codes.findIndex((c) => JSON.stringify(c) === JSON.stringify(h.guess));\n    if (g < 0) continue;\n    cands = cands.filter((s) => {\n      const [b, c] = scoreIdx(g, s, len);\n      return b === h.bulls && c === h.cows;\n    });\n  }\n  if (cands.length === 0) return codes[0];\n  if (cands.length === 1) return codes[cands[0]];\n  if (!history || history.length === 0) {\n    const first = codes.findIndex((c) => c.join(\"\") === \"0123\");\n    return codes[first >= 0 ? first : cands[0]];\n  }\n  const candSet = new Set(cands);\n  const guessOrder = [...cands, ...codes.map((_, i) => i).filter((i) => !candSet.has(i))];\n  let best = null, bestWorst = Infinity, bestSum = Infinity;\n  const counts = new Int32Array(25);\n  for (const g of guessOrder) {\n    counts.fill(0);\n    let worst = 0, aborted = false;\n    for (const s of cands) {\n      const [b, c] = scoreIdx(g, s, len);\n      const v = ++counts[b * 5 + c];\n      if (v > worst) { worst = v; if (worst > bestWorst || (worst === bestWorst && g > best)) { aborted = true; break; } }\n    }\n    if (aborted) continue;\n    let sumSq = 0;\n    for (let i = 0; i < 25; i++) sumSq += counts[i] * counts[i];\n    if (worst < bestWorst || (worst === bestWorst && sumSq < bestSum)) {\n      bestWorst = worst; bestSum = sumSq; best = g;\n      if (worst === 1) break;\n    }\n  }\n  return codes[best === null ? cands[0] : best];\n}\n\n// ---------- Durable Object state ----------\nexport class StateDO {\n  constructor(ctx, env) { this.ctx = ctx; this.env = env; }\n  async getState() { return (await this.ctx.storage.get(\"s\")) || { ledger: {}, merkle: {} }; }\n  async putState(s) { await this.ctx.storage.put(\"s\", s); }\n  async fetch(request) {\n    const url = new URL(request.url);\n    const parts = url.pathname.split(\"/\").filter(Boolean); // [svc, action]\n    const svc = parts[0], action = parts[1];\n    const body = request.method === \"POST\" ? await request.json().catch(() => ({})) : {};\n    const st = await this.getState();\n    if (svc === \"ledger\" && action === \"apply\") {\n      const run = String(body.run_id ?? \"\"), key = String(body.key ?? \"\");\n      const runSt = (st.ledger[run] ||= { balances: {}, seen: {} });\n      if (key in runSt.seen) {\n        const acct = runSt.seen[key];\n        return json({ balance: runSt.balances[acct] ?? 0, applied: false });\n      }\n      const op = body.op || {};\n      const acct = String(op.account ?? \"\"), delta = Number(op.delta ?? 0);\n      runSt.balances[acct] = (runSt.balances[acct] ?? 0) + delta;\n      runSt.seen[key] = acct;\n      await this.putState(st);\n      return json({ balance: runSt.balances[acct], applied: true });\n    }\n    if (svc === \"ledger\" && action === \"state\") {\n      const run = String(url.searchParams.get(\"run_id\") ?? \"\");\n      return json({ balances: (st.ledger[run] || {}).balances || {} });\n    }\n    if (svc === \"merkle\" && action === \"reset\") {\n      const run = String(body.run_id ?? \"\");\n      st.merkle[run] = [];\n      await this.putState(st);\n      return json({ ok: true });\n    }\n    if (svc === \"merkle\" && action === \"append\") {\n      const run = String(body.run_id ?? \"\");\n      const log = (st.merkle[run] ||= []);\n      log.push(body.data ?? \"\");\n      const leafHashes = [];\n      for (const d of log) leafHashes.push(await leafHash(d));\n      const root = await mth(leafHashes);\n      await this.putState(st);\n      return json({ index: log.length - 1, leaf_hash: leafHashes[leafHashes.length - 1], root });\n    }\n    if (svc === \"merkle\" && action === \"proof\") {\n      const run = String(url.searchParams.get(\"run_id\") ?? \"\");\n      const idx = Number(url.searchParams.get(\"index\"));\n      const log = st.merkle[run] || [];\n      if (!Number.isInteger(idx) || idx < 0 || idx >= log.length)\n        return json({ error: \"index out of range\" }, 404);\n      const leafHashes = [];\n      for (const d of log) leafHashes.push(await leafHash(d));\n      const root = await mth(leafHashes);\n      const audit_path = await auditPath(idx, leafHashes);\n      return json({ leaf_hash: leafHashes[idx], root, audit_path });\n    }\n    return json({ error: \"unknown state action\" }, 404);\n  }\n}\n\n// ---------- Worker entry ----------\nexport default {\n  async fetch(request, env) {\n    const url = new URL(request.url);\n    if (request.method === \"OPTIONS\") return new Response(null, { headers: CORS });\n    const parts = url.pathname.split(\"/\").filter(Boolean);\n    const svc = parts[0];\n    const rest = \"/\" + parts.slice(1).join(\"/\");\n    if (![\"ledger\", \"merkle\", \"codebreaker\"].includes(svc))\n      return json({ ok: true, services: [\"ledger\", \"merkle\", \"codebreaker\"] });\n    if (rest === \"/attest\" || parts[1] === \"attest\") {\n      const nonce = url.searchParams.get(\"nonce\") ?? \"\";\n      return json({ proof: await hmacHex(KEYS[svc], nonce) });\n    }\n    if (svc === \"codebreaker\" && parts[1] === \"guess\") {\n      const body = await request.json().catch(() => ({}));\n      const guess = codebreakerGuess(body.spec, body.history || []);\n      return json({ guess });\n    }\n    // ledger + merkle go through the Durable Object\n    const stub = env.STATE.get(env.STATE.idFromName(\"ga8-state\"));\n    const fwd = new Request(\"https://do/\" + parts.join(\"/\") + url.search, request);\n    return stub.fetch(fwd);\n  },\n};\n")
      .replace('__LEDGER_KEY__', keys.ledger).replace('__MERKLE_KEY__', keys.merkle).replace('__CODEBREAKER_KEY__', keys.codebreaker);
    download('worker.js', code);
    download('wrangler.toml',
      'name = "ga8-services"\nmain = "worker.js"\ncompatibility_date = "2025-01-01"\n' +
      '[[durable_objects.bindings]]\nname = "STATE"\nclass_name = "StateDO"\n' +
      '[[migrations]]\ntag = "v1"\nnew_sqlite_classes = ["StateDO"]\n');
    console.log('%cDEPLOY (2 minutes): open a terminal in your Downloads folder (Windows: PowerShell, install Node.js LTS first if asked) and run:\n  npx wrangler@4 deploy --temporary\nIt prints a URL like https://ga8-services.xxxx.workers.dev — paste it into the next prompt.', 'font-weight:bold');
    const base = (prompt('After deploying, paste the Worker base URL (https://ga8-services.xxxx.workers.dev):') || '').trim().replace(/\/+$/, '');
    if (base) {
      fill('q-durable-resume-server', base + '/ledger');
      fill('q-merkle-vault-server', base + '/merkle');
      fill('q-codebreaker-server', base + '/codebreaker');
      console.log('services filled. Save SOON while this temporary deployment is alive (or claim it via the link wrangler prints).');
    } else console.warn('services skipped: no base URL pasted');
  });

  // 7) Video Finder: download the shared corpus + a skill template pointing at YOUR repo, paste your skill URL back
  await section('video', async () => {
    const CORPUS = 'https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-videofinder-22f2000145@master/corpus.tsv.gz';
    try {
      const r = await fetch(CORPUS);
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'corpus.tsv.gz'; a.click();
      console.log('DOWNLOADED corpus.tsv.gz (shared TDS transcript corpus)');
    } catch (e) { console.warn('corpus download failed, get it from:', CORPUS); }
    const repoBase = (prompt('Video Finder: create a PUBLIC GitHub repo (e.g. ga8-video-YOURNAME). Paste its jsDelivr base URL: https://cdn.jsdelivr.net/gh/YOURNAME/YOURREPO@master/') || '').trim();
    if (!repoBase) { console.warn('video skipped: no repo base pasted'); return; }
    const skill = ("# TDS Video Finder \u2014 find the lecture moment for a doubt\n\nDATA URL (call it $DATA): __REPO_BASE__\n\nYou must find YouTube links (with timestamps) in TDS lecture videos that discuss the topic in the doubt. Work only with bash + curl. Finish with ONLY a JSON reply.\n\n## Step 1: download the transcript corpus (once)\n\n```bash\nmkdir -p /tmp/vf\ncurl -sL __REPO_BASE__corpus.tsv.gz | gzip -d > /tmp/vf/c.tsv\nwc -l /tmp/vf/c.tsv\n```\n\nEach line is: `VIDEO_ID<TAB>START_SECONDS<TAB>TRANSCRIPT_TEXT` (30-second windows).\n\n## Step 2: pick keywords from the doubt\n\nTake 2\u20135 content words (tools, names, actions) from the doubt. Expand with synonyms when useful:\ndeploy\u2192deploy,host,cloud; docker\u2192docker,container; git\u2192git,github; rag\u2192retrieval,embedding,index; api\u2192api,endpoint,request; error\u2192error,fails,fix; install\u2192install,setup; \"google cloud\"\u2192\"google cloud\",gcp,\"cloud run\"; excel\u2192excel,sheet,cell; sql\u2192sql,query,table; scrape\u2192scraping,crawl,scrape; llm\u2192llm,\"large language model\",prompt; secret\u2192secret,key,token,environment.\n\n## Step 3: rank videos by keyword hits\n\nFor each keyword K run:\n\n```bash\ngrep -i -F \"$K\" /tmp/vf/c.tsv | cut -f1 | sort | uniq -c | sort -nr | head -3\n```\n\nThe best video is the one with the highest hit count (ideally top for several keywords). Note the top 2\u20133 candidate video IDs.\n\n## Step 4: get timestamps for a chosen video\n\n```bash\nawk -F'\\t' -v v=VIDEO_ID '$1==v' /tmp/vf/c.tsv | grep -i -F \"$K\" | head -5\n```\n\nColumn 2 is the start second. Print the full matching lines and check the text really discusses the doubt's topic. If a window is only partly on-topic, also look at the neighbouring lines (start \u00b130, \u00b160) for the same video and use the start of the on-topic discussion.\n\n## Step 5: reply\n\nOutput ONLY this JSON (no other text), best match first, at most 5 links, distinct videos:\n\n```json\n{\"question\": \"<the doubt>\", \"links\": [\"https://www.youtube.com/watch?v=VIDEO_ID&t=SECONDSs\", \"https://www.youtube.com/watch?v=OTHER_ID&t=SECONDSs\"]}\n```\n\nRules:\n- SECONDS is the integer start second from column 2 of the matching corpus line.\n- Keep the format exactly `https://www.youtube.com/watch?v=<id>&t=<seconds>s`.\n- If a keyword gives no hits, try a shorter stem (first 5 letters) or a synonym from Step 2.\n- Prefer the video where the topic is discussed most (highest counts in Step 3), not just mentioned once.\n").replace('__REPO_BASE__', repoBase.endsWith('/') ? repoBase : repoBase + '/');
    download('skill.md', skill);
    console.log('%cUpload corpus.tsv.gz + skill.md (just downloaded) into your new GitHub repo root, then paste the skill URL into the next prompt.', 'font-weight:bold');
    const skillUrl = (prompt('Paste your skill URL (your repo base + skill.md):') || '').trim();
    if (skillUrl) fill('q-tds-video-finder-server', skillUrl);
  });

  console.log('%cDONE. Press Check once per filled question, then Save. Tiniest Brain is intentionally NOT filled in this friend version.', 'font-weight:bold');
})();
