# GA8 Friend Solver

One console paste that auto-fills most of TDS 2026-09 **GA8** from *your own*
logged-in exam account, creates your deployed services + Video Finder skill
from *your own* attest keys, and interviews the Spec Game client for you.

Covers: Burn Notice (1) · Deep Research (1) · Phish Desk (1) ·
Formaliser (up to 2) · Spec Game (2) · Durable Ledger (2) · Merkle Vault (2) ·
Codebreaker (2) · Video Finder (2, graded after the deadline).
**Not included:** Tiniest Brain (each student needs their own trained model).

---

## Step 1 — Run the solver in the browser (2 minutes)

1. Open your GA8 exam page while **signed in** (questions visible).
2. Press `Ctrl+Shift+J` (opens the browser Console).
   If Chrome blocks pasting, type `allow pasting` and press Enter first.
3. Paste this one line and press Enter:

```js
await import('https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-solver-22f2000145@bb56cda735429b8e5348e6af8dee5059f7ad7b4f/ga8-friend-solver.js')
```

4. It reads your token from the page automatically (`localStorage`)
   and fills Burn / Research / Phish / Formaliser live from your data,
   and downloads `model.mzn`.
5. When prompted, paste your **AI Pipe token** (free at
   [aipipe.org](https://aipipe.org) — sign up, copy the token from your
   dashboard). The solver interviews the client within budget, applies the
   SOP-governed values, and fills Spec Game with receipts.
6. It then downloads **`worker.js`** and **`wrangler.toml`** into your
   Downloads folder and waits at a prompt. Do Step 2 next, then come back
   and paste the printed URL into that prompt.

## Step 2 — Deploy your worker (one terminal command, 2 minutes)

Your browser downloads are in `~/Downloads`. Get a terminal into that
folder and deploy. **One-time prerequisite:** install Node.js LTS from
[nodejs.org](https://nodejs.org) (verify with `node -v` → v22 or higher).

### Windows (PowerShell)

```powershell
cd $env:USERPROFILE\Downloads
npx -y wrangler@4.175.0 deploy --temporary
```

(If PowerShell blocks `npx`, use `npx.cmd -y wrangler@4.175.0 deploy --temporary`.)

### Windows (CMD)

```bat
cd %USERPROFILE%\Downloads
npx -y wrangler@4.175.0 deploy --temporary
```

### macOS (Terminal)

```bash
cd ~/Downloads
npx -y wrangler@4.175.0 deploy --temporary
```

### Linux

```bash
cd ~/Downloads
npx -y wrangler@4.175.0 deploy --temporary
```

Notes:

- First run downloads Wrangler (wait 1–2 minutes). If it asks to accept
  Cloudflare's Terms, type `yes`.
- It prints a URL like `https://ga8svc.xxxx.workers.dev` **and** a
  `Claim URL: https://dash.cloudflare.com/claim-preview?claimToken=...`.
- **Open the Claim URL within the hour** and sign up free
  (email or Google). Unclaimed temporary deployments expire after
  **60 minutes** — claimed ones are permanent.
- Go back to the exam tab and paste the `workers.dev` URL into the
  waiting prompt. Ledger, Merkle, Codebreaker and Video Finder
  (`/skill`) are filled from it.

## Step 3 — (Optional, Formaliser +0.4) host your model

The solver already downloaded `model.mzn` for your instance and filled
the assignment + objective. To also earn the model_url component:

1. Create a public GitHub repo, upload `model.mzn` to its root.
2. Open `https://raw.githubusercontent.com/YOURNAME/YOURREPO/main/model.mzn`
   (fix the branch name if yours differs) and copy that URL.
3. Replace the empty `model_url` value in the Formaliser answer box with it.

## Step 4 — Check, then Save

- Press **Check once per question**, review the scores, then **Save**.
- Check/Save attempts are limited per question (Burn/Phish/Research 4,
  Formaliser 5, Spec 6, services 8 per 24h; the last attempt is reserved
  for Save). **Your last saved score per question is what counts** —
  re-saving rechecks everything and consumes attempts, and
  deployed-service questions are graded live, so Save while your
  deployment is claimed/alive.
- Video Finder scores 0 at Check time by design: it is graded after the
  deadline by running your skill on 20 doubts. Keep the deployment
  claimed and up.

## Troubleshooting

| Problem | Fix |
|---|---|
| “Sign in first” alert | Sign in on the exam page, reload, paste again |
| Console paste blocked | Type `allow pasting` in the console first |
| `node` not found / wrong version | Install Node.js LTS (≥22), reopen terminal |
| PowerShell: running scripts disabled | Use `npx.cmd …` instead of `npx …` |
| Wrangler: unknown flag | Use exactly `wrangler@4.175.0` |
| Deployment expired | Re-run Step 2 (it prints a fresh URL); update the 4 boxes with the new base URL, then Save again |
| Spec prompt rejected | Check the AI Pipe token is complete (no spaces), from aipipe.org dashboard |

## How it works (no secrets in this repo)

- Your exam token is read at runtime from your own browser
  (`localStorage.user`) — nothing is uploaded anywhere.
- Burn/Research/Phish/Formaliser are computed live per student
  (personalized targets), so the same link works for every student.
- Spec receipts come from interviewing the client with *your* AI Pipe
  token in *your* browser session.
- `worker.js` is generated in your browser with *your* attest keys
  (fetched via `questionData`) and deployed from *your* machine.
- Video Finder: the same worker serves your personalized `skill.md`
  and streams the shared TDS transcript corpus, so every student has a
  unique skill URL.
