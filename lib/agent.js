// SplitSettle — the agent.
// A small reasoning loop over every user message:
//   1. UNDERSTAND — parse the sentence into a structured expense.
//   2. VALIDATE  — policy checks (amount, people, payer in group, shares).
//   3. PLAN      — recompute balances + the minimal settlement plan.
//   4. ACT       — record the expense and the new plan on the ledger.
//   5. VERIFY    — re-check the books still sum to zero.
// Invalid requests are refused with a plain-language reason, never guessed.

const { parseExpense } = require("./parse");
const { Ledger } = require("./ledger");

const fmt = (n) => `$${n.toFixed(2)}`;

class Agent {
  constructor() {
    this.ledger = new Ledger();
    this.log = []; // agent activity trace
  }

  trace(step, detail) {
    this.log.push({ step, detail, at: new Date().toISOString() });
  }

  handleMessage(text) {
    const steps = [];
    const say = (step, detail) => {
      steps.push({ step, detail });
      this.trace(step, detail);
    };

    // 1. UNDERSTAND
    const parsed = parseExpense(text);
    if (!parsed.ok) {
      say("UNDERSTAND", `Could not parse that: ${parsed.error}`);
      say("VALIDATE", "Refused — no expense recorded. Asking the user to rephrase.");
      return { ok: false, error: parsed.error, steps, state: this.ledger.state() };
    }
    say(
      "UNDERSTAND",
      `Parsed: ${parsed.payer} paid ${fmt(parsed.amount)} for "${parsed.description}"` +
        (parsed.shares
          ? `, explicit shares ${Object.entries(parsed.shares).map(([n, v]) => `${n} ${fmt(v)}`).join(", ")}`
          : parsed.participants
            ? `, split between ${parsed.participants.join(", ")}`
            : ", split across the whole group")
    );

    // 2. VALIDATE
    let participants = parsed.participants;
    if (!participants) {
      if (this.ledger.group.length < 2) {
        const err =
          "No split list and no group yet — tell me who to split with, e.g. '...split between Alice, Bob and Carol'.";
        say("VALIDATE", `Refused — ${err}`);
        return { ok: false, error: err, steps, state: this.ledger.state() };
      }
      participants = [...this.ledger.group];
      say("VALIDATE", `No split list given — using the current group: ${participants.join(", ")}.`);
    }
    if (participants.length < 2) {
      const err = "A split needs at least 2 people — only one person was named.";
      say("VALIDATE", `Refused — ${err}`);
      return { ok: false, error: err, steps, state: this.ledger.state() };
    }
    if (!participants.includes(parsed.payer)) {
      // "split with Alice and Carol" said by Bob means Bob shares it too —
      // the payer is part of the split unless they explicitly say otherwise.
      participants = [parsed.payer, ...participants];
      say("VALIDATE", `Payer ${parsed.payer} wasn't named in the split list — included them (they shared the cost).`);
    }
    const added = [];
    for (const p of participants) {
      if (this.ledger.addMember(p)) added.push(p);
    }
    if (added.length) say("VALIDATE", `New to the group: ${added.join(", ")} — added automatically.`);
    say("VALIDATE", `Checks passed: ${fmt(parsed.amount)} > 0, ${participants.length} people, payer in split.`);

    // 3. PLAN + 4. ACT
    const expense = this.ledger.addExpense({ ...parsed, participants });
    const plan = this.ledger.refreshPlan();
    say("PLAN", `Recomputed balances. Minimal settlement plan: ${plan.length} transfer(s).`);
    say(
      "ACT",
      `Recorded ${expense.id}: ${expense.payer} ${fmt(expense.amount)} for "${expense.description}". ` +
        (plan.length
          ? `Plan: ${plan.map((p) => `${p.from} → ${p.to} ${fmt(p.amount)}`).join("; ")}.`
          : "Everyone is even — nothing to settle.")
    );

    // 5. VERIFY
    const bal = this.ledger.balances();
    const sum = Object.values(bal).reduce((a, b) => a + b, 0);
    say(
      "VERIFY",
      sum === 0
        ? `Books balance: all balances sum to $0.00 across ${Object.keys(bal).length || 0} open balance(s).`
        : `WARNING: balances sum to $${(sum / 100).toFixed(2)} — books do not balance.`
    );

    return { ok: true, expense, steps, state: this.ledger.state() };
  }

  markPaid(id) {
    const r = this.ledger.markPaid(id);
    if (r.ok) {
      this.trace("ACT", `Settlement ${id} marked paid (${r.settlement.from} → ${r.settlement.to} ${fmt(r.settlement.amount)}), receipt ${r.settlement.receipt}.`);
      this.ledger.refreshPlan();
    }
    return { ...r, state: this.ledger.state() };
  }

  reset() {
    this.ledger.reset();
    this.log = [];
  }
}

module.exports = { Agent, fmt };
