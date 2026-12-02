# SplitSettle — the agent that settles group expenses

**Built for [SLAY HACKS 2026](https://slayy-hacks.devpost.com/)** (Devpost, global online AI hackathon).

🎬 **[Demo video](https://www.youtube.com/watch?v=MuoOrf79TEk)** · 🏆 **[Devpost submission](https://devpost.com/software/splitsettle-the-agent-that-settles-group-expenses)** · ⚡ **[Run it in 30 seconds](#try-it-in-30-seconds-for-judges)**

SplitSettle is a small AI agent that settles group expenses from plain language. You type what happened — *"Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave"* — and the agent understands it, checks it, works out who owes whom, and produces the **fewest transfers possible** to settle everybody to zero. No spreadsheets, no chasing friends for money.

![SplitSettle demo: expenses in plain language, balances and the minimal settlement plan](demo/shot-02-demo.png)

## Try it in 30 seconds (for judges)

Requires Node.js 18+ — **zero dependencies, nothing to install**.

```bash
node server.js     # web UI at http://localhost:4173
```

Open the UI and click **"Load demo trip"**. Three expenses totalling $225.00 (dinner $120, taxi $45, groceries $60) produce balances Alice +$60.00, Bob −$15.00, Dave −$45.00, Carol $0.00 — and a minimal plan of just **2 transfers** (Dave → Alice $45.00, Bob → Alice $15.00). Mark both paid and every balance lands at exactly $0.00, with a receipt for each settlement.

Prefer the terminal? `node cli.js` runs the same scenario as a scripted demo, and `npm test` runs the full test suite (24 tests, all passing).

## The problem

After any group trip, dinner or shared flat, somebody paid and everybody owes a bit of everybody else. Working out the settlement by hand is error-prone, and naive "everyone pays the payer back" needs far more transfers than necessary. SplitSettle turns the whole thing into one sentence per expense.

## How the agent works

Every message runs through a five-step reasoning loop, shown live in the UI:

1. **UNDERSTAND** — parse the sentence into a structured expense (payer, amount, description, participants, or explicit shares like *"Bob owes $60, Carol owes $40"*).
2. **VALIDATE** — policy checks: amount must be positive, at least 2 people in the split, shares can't exceed the amount paid. New names are added to the group automatically and flagged. Invalid requests are **refused with a plain-language reason — never guessed**.
3. **PLAN** — recompute net balances and a minimal-transfer settlement plan (greedy largest-debtor-pays-largest-creditor, at most *n−1* transfers for *n* people).
4. **ACT** — record the expense and the new plan on the ledger.
5. **VERIFY** — re-check the books still sum to exactly $0.00 (all money is tracked in integer cents, so no floating-point drift).

Settlements can be marked paid in the UI; each one gets a receipt id, and the plan re-computes so the group converges to all-zero balances.

## Demo scenario

```
> Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave
> Bob paid $45 for taxi, split with Alice and Carol
> Carol paid $60 for groceries, split between Alice, Bob, Carol and Dave
> Dave paid $-20 for nothing        → refused (negative amount)

Balances:  Alice +$60.00 · Bob −$15.00 · Dave −$45.00 · Carol $0.00
Plan (2 transfers, the minimum):  Dave → Alice $45.00 · Bob → Alice $15.00
Mark both paid → all settled, $225.00 spent in total.
```

## Run it

Requires Node.js 18+ — **zero dependencies, nothing to install**.

```bash
node server.js            # web UI at http://localhost:4173
node cli.js               # scripted terminal demo of the scenario above
npm test                  # 24 tests: parser, settlement engine, agent guardrails
```

Open the UI and click **"Load demo trip"**, or type your own expenses. Example inputs the parser understands:

- `Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave`
- `Bob covered 45 for taxi, split with Alice and Carol`
- `Alice covered $90 for dinner, split 3 ways: Alice, Bob, Dave`
- `Alice paid $100 for groceries, Bob owes $60, Carol owes $40` (unequal shares — Alice covers the rest)
- `Dave paid $-20 for nothing` (refused — negative amount)

## Project layout

```
server.js            zero-dependency HTTP server + JSON API
cli.js               scripted terminal demo (demo/cli-demo.out)
lib/
  parse.js           natural-language expense parser
  settle.js          balances + minimal-transfer settlement engine
  ledger.js          group / expense / settlement ledger with receipts
  agent.js           the five-step agent loop + policy guardrails
public/
  index.html         web UI
  app.js             UI logic (fetch API)
  style.css
test/                node:test suites (24 tests, all passing)
demo/                screenshots + demo video frames
```

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/state` | Full ledger state: group, expenses, balances, settlements, agent log |
| `POST` | `/api/message` | `{ "text": "..." }` → agent trace + updated state |
| `POST` | `/api/settle` | `{ "id": "STL-001" }` → mark a settlement paid, get its receipt |
| `POST` | `/api/reset` | Fresh ledger |

## Honest notes

- SplitSettle is a **local demo ledger**: settlements are recorded and receipted in the app, not executed as real on-chain or bank transfers. Wiring the plan to a real payment rail (e.g. a stablecoin transfer per settlement) is the obvious next step.
- The parser is a rule-based language understander tuned for expense sentences — it handles the patterns above well, but it is not a general-purpose LLM and will ask you to rephrase anything outside those patterns rather than guessing.
- Built from scratch for SLAY HACKS 2026. It shares the "agent settles money" theme with the author's earlier SetPay (recurring payments) and AgentPay (session-key vault) projects, but no code is copied from either — different problem, different codebase.

## Licence

MIT — see [LICENSE](LICENSE).
