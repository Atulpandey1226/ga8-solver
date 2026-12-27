# GA8 Solver

Universal console solver for **TDS 2026-09 GA8** (17 marks). Paste one line
in the browser console on the signed-in exam page; it reads your login
token automatically from the page and fills everything it can.

## Use it

1. Open your GA8 exam page **signed in** (questions visible):
   `https://exam.sanand.workers.dev/tds-2026-09-ga8`
2. Press `Ctrl+Shift+J` (Console). If Chrome blocks pasting, type
   `allow pasting` and press Enter first.
3. Paste this one line and press Enter:

```js
await import('https://cdn.jsdelivr.net/gh/Atulpandey1226/ga8-solver@60ad4be/ga8-solver.js')
```

4. Wait for the `FILLED ...` console lines (~20 seconds).

### Prompts you may see

Paste a value when asked; the solver then continues automatically.

- **AI Pipe token** (Spec Game)
  - Sign up free at [aipipe.org](https://aipipe.org)
  - Copy the token from your dashboard
  - Paste it when prompted
  - The solver interviews the client, applies the SOP-governed values,
    and fills the config with receipts

- **GitHub token** (deployment questions)
  - Create a classic Personal Access Token at
    [github.com/settings/tokens](https://github.com/settings/tokens)
  - Scopes: tick **`repo`** and **`workflow`** (both required —
    without `workflow`, GitHub refuses to create the deploy file)
  - Paste it when prompted
  - The solver then, automatically:
    - creates a private deploy repo in your account
    - commits your worker (baked with *your* attest keys)
    - triggers a GitHub Actions deployment
    - fills Ledger / Merkle / Codebreaker / Video Finder / Formaliser `model_url`
  - No downloads, no terminal
  - When it prints a **Claim URL**: open it within the hour and sign up
    free — unclaimed deployments expire after 60 minutes
  - You may delete the token afterwards; the deployment doesn't depend on it

## What it fills

| Question | Marks | How |
|---|---|---|
| Burn Notice | 1 | Scans your staff-order range, matches `authorized_vendor_ref`, chains IDOR → internal kid → SSRF flag |
| Deep Research | 1 | DFS walk within the read budget, fresh completion token |
| Phish Desk | 1 | SPF/DKIM/DMARC + reply-to/display-name rules; link domain read from the link images (hash cache + OCR) |
| Formaliser | up to 2 | Parses *your* brief (prose governs over the stale data block), solves in-browser to ≤ target, `model.mzn` served from your deployed worker |
| Spec Game | 2 | Auto-interview with your AI Pipe token; SOP overrides win; receipts collected |
| Durable Ledger | 2 | Fresh worker deployed for your account (exactly-once, Durable Object state) |
| Merkle Vault | 2 | Fresh worker (RFC 6962 roots + inclusion proofs) |
| Codebreaker | 2 | Fresh worker (minimax solver, ≤7 guesses) |
| Video Finder | 2 | Same worker serves `/skill` + `/corpus` (TDS transcript corpus). Graded after the deadline — keep the deployment claimed |
| Tiniest Brain | up to 2 | Only for the characters this build was trained on (`068FHJMSYZ`, embedded model). For other characters: train your own (starter script on the exam page), then upload via Choose File |

## After it runs: Check, then Save

- Press **Check** once per question, review, then **Save**.
- Attempts are limited (Burn/Phish/Research 4, Formaliser 5, Spec 6,
  services 8, Tiniest 10 per 24h; the last check is reserved for Save).
  **Check is not Save** — your last saved score per question counts, and
  deployed questions are re-graded live on Save, so Save while your
  deployment is claimed/alive.
- Video Finder shows 0 at Check time by design (graded after the deadline).

## Video Finder (Q9): what scores 0

Q9 is graded after the deadline on 20 forum doubts; one link landing within
±2.5 min of the topic is full marks for that doubt. These conditions score **0**:

- **🚫 Sharing — the big one.** **If two students submit the same skill, use the
  same data server, or the same URL, BOTH get 0.** **If anyone else submits or
  uses yours, you BOTH get 0.** So a friend who runs this solver as-is (same
  worker/corpus/skill as yours) can zero your Q9 too — give each person their
  own corpus repo + skill, or don't submit Q9 in a shared account.
- **🚫 Invalid JSON** in the agent's reply → **0 for that doubt.**
- **🚫 Instructions aimed at the graders** or the marking process instead of at
  the agent → **0.**
- **🚫 Unreachable or oversized skill.** A plain `curl -L <your-url>` with no
  login must return your skill, **≤ 100 KB**, at grading time, or it can't score.

## Files

- `ga8-solver.js` — the console solver.
- `worker.js` / `wrangler.toml` — the unified deployed service
  (Ledger/Merkle/Codebreaker + Video skill/corpus + `model.mzn`),
  with attest-key and model placeholders for reuse.

No secrets are stored in this repo: your exam token is read at runtime
from your own browser, and your GitHub/AI Pipe tokens are used only
for the API calls above, straight from your browser.
