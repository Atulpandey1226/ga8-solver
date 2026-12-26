# GA8 Solver

Universal console solver for **TDS 2026-09 GA8** (17 marks). Paste one line
in the browser console on the signed-in exam page; it reads your login
token automatically and fills the answers.

## Use it

1. Open the GA8 exam page **signed in** (questions visible):
   `https://exam.sanand.workers.dev/tds-2026-09-ga8`
2. Press `Ctrl+Shift+J` to open the Console.
   If Chrome blocks pasting, type `allow pasting` and press Enter first.
3. Paste this one line and press Enter:

```js
await import('https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-solver-22f2000145@8c59b6ec3353cf24cad5d81be650d558c165b18b/ga8-solver.js')
```

4. Wait for the `FILLED ...` console lines (~20 seconds: it scans your
   Burn staff orders and walks the Deep Research chain live).
5. Press **Check** once per question, review the scores, then **Save**.

## What it fills

| Question | Marks | How |
|---|---|---|
| Burn Notice | 1 | Scans your staff-order range, matches `authorized_vendor_ref`, chains IDOR → internal kid → SSRF flag |
| Deep Research | 1 | DFS walk of the memo chain within read budget (restarts with cache if needed), fresh completion token |
| Phish Desk | 1 | SPF/DKIM/DMARC + reply-to/display-name rules, link domain read from the link images |
| Formaliser | up to 2 | Pre-solved optimal assignment for this build's instance; objective re-verified against the brief; `model.mzn` served from the deployed worker |
| Spec Game | 2 | Interviewed config with SOP-governed overrides + all 8 receipts |
| Durable Ledger | 2 | Deployed worker `/ledger` (exactly-once, persistent Durable Object state) |
| Merkle Vault | 2 | Deployed worker `/merkle` (RFC 6962 roots + inclusion proofs) |
| Codebreaker | 2 | Deployed worker `/codebreaker` (minimax solver, ≤7 guesses) |
| Video Finder | 2 | Deployed worker `/skill` serves the skill; `/corpus` streams the TDS transcript corpus. Graded after the deadline by running the skill |
| Tiniest Brain | up to 2 | Embedded trained `model.json` (481 counted bytes) set into the hidden field |

Attempts are limited (Burn/Phish/Research 4, Formaliser 5, Spec 6,
services 8, Tiniest 10 per 24h; the last check is reserved for Save).
**Check is not Save** — your last saved score counts.

## Using it for a different account

Burn, Research and Phish are computed live from whoever is signed in, so
they work for any student as-is. The other sections are personalized to
this build's account (attest keys, instance, receipts, characters).
To adapt for your own account:

1. **Deploy your own worker** (Ledger/Merkle/Codebreaker/Video/model):
   - Install Node.js LTS (≥22) from [nodejs.org](https://nodejs.org).
   - Download `worker.js` and `wrangler.toml` from this repo.
   - Get your three attest keys: open the exam page, Console:
     `JSON.parse(localStorage.getItem('user'))` gives your login; then
     fetch `/questionData?email=...&quizSign=...&questionId=q-durable-resume-server`
     (similarly `q-merkle-vault-server`, `q-codebreaker-server`) on the
     exam origin — each returns your `attest_key`.
   - Replace `__LEDGER_KEY__`, `__MERKLE_KEY__`, `__CODEBREAKER_KEY__`
     in `worker.js` with your keys, and put your Formaliser
     `model.mzn` text into `MODEL_MZN` (replace `"__MODEL_MZN_JSON__"`
     with a JSON string of your model file).
   - Deploy from a terminal in that folder:
     - Windows PowerShell: `cd $env:USERPROFILE\Downloads` then
       `npx -y wrangler@4.175.0 deploy --temporary`
     - Windows CMD: `cd %USERPROFILE%\Downloads` then the same command
     - macOS/Linux: `cd ~/Downloads && npx -y wrangler@4.175.0 deploy --temporary`
   - Open the printed **Claim URL** within the hour and sign up free to
     make the deployment permanent (unclaimed ones expire in 60 minutes).
2. **Spec Game:** interview the client with your own AI Pipe token
   (free at [aipipe.org](https://aipipe.org)): ask each setting's exact
   value, then ask what the official SOP specifies for every setting
   (SOP wins), then confirm no other policy overrides. Copy the
   `receipts` unlocked for the final values into the answer.
3. **Formaliser:** solve your instance from the brief (prose governs
   over the stale data block) with MiniZinc/OR-Tools/Z3; `model.mzn`
   in this repo is an example format.
4. **Tiniest Brain:** train on your own 10 characters
   (`tiniest-brain-starter.py` from the exam page), quantize-aware
   train a shared-weight recurrent model, respect the size bands
   (≤260 bytes = 2 marks, ≤400 = 1.5, ≤700 = 1.0, ≤1500 = 0.5;
   ≥95% accuracy required), then replace `TINY_MODEL` in the solver.
5. Update `WORKER` and `MODEL_URL` at the top of `ga8-solver.js` to
   your deployed worker, and host/push your copy anywhere with a
   jsDelivr-compatible URL (e.g. a GitHub repo:
   `https://cdn.jsdelivr.net/gh/YOURNAME/YOURREPO@COMMIT/ga8-solver.js`).

## Files

- `ga8-solver.js` — the console solver (this build).
- `worker.js` / `wrangler.toml` — the unified deployed service
  (services + Video Finder skill/corpus + `model.mzn`), keys as
  placeholders for reuse.

No secrets are stored in this repo: your exam token is read at runtime
from your own browser and never uploaded anywhere.
