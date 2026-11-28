// SplitSettle — ledger.
// In-memory record of the group, expenses and settlements. A settlement is
// recorded as a transfer with a receipt id; marking it paid moves money on
// the ledger (it becomes a compensating expense in the balances).

const { computeBalances, planSettlements } = require("./settle");

class Ledger {
  constructor() {
    this.reset();
  }

  reset() {
    this.group = []; // member names, in first-seen order
    this.expenses = []; // { id, payer, amount, description, participants, shares, raw }
    this.settlements = []; // { id, from, to, amount, status: 'pending'|'paid', receipt }
    this.seq = 0;
  }

  addMember(name) {
    if (!this.group.includes(name)) {
      this.group.push(name);
      return true; // newly added
    }
    return false;
  }

  addExpense(e) {
    this.seq += 1;
    const expense = { id: `EXP-${String(this.seq).padStart(3, "0")}`, ...e };
    this.expenses.push(expense);
    return expense;
  }

  // Balances after applying expenses AND paid settlements.
  balances() {
    const bal = computeBalances(this.expenses);
    for (const s of this.settlements) {
      if (s.status !== "paid") continue;
      // A paid settlement is money moving from debtor to creditor:
      // debtor's balance rises by amount, creditor's falls.
      bal[s.from] = (bal[s.from] || 0) + Math.round(s.amount * 100);
      bal[s.to] = (bal[s.to] || 0) - Math.round(s.amount * 100);
      if (bal[s.from] === 0) delete bal[s.from];
      if (bal[s.to] === 0) delete bal[s.to];
    }
    return bal;
  }

  // Rebuild the pending settlement plan from current balances, replacing
  // any still-pending settlements (they are re-planned, never duplicated).
  // Pending ids are plan positions (STL-001, STL-002, ...) numbered after
  // the already-paid settlements, so they never collide with paid ones.
  // Once paid, a settlement keeps its id and gains a permanent receipt.
  refreshPlan() {
    const bal = this.balances();
    const plan = planSettlements(bal);
    const paid = this.settlements.filter((s) => s.status === "paid");
    const next = [...paid];
    plan.forEach((p, i) => {
      next.push({
        id: `STL-${String(paid.length + i + 1).padStart(3, "0")}`,
        from: p.from,
        to: p.to,
        amount: p.amount,
        status: "pending",
        receipt: null,
      });
    });
    this.settlements = next;
    return this.settlements.filter((s) => s.status === "pending");
  }

  markPaid(id) {
    const s = this.settlements.find((x) => x.id === id);
    if (!s) return { ok: false, error: `No settlement ${id}.` };
    if (s.status === "paid") return { ok: false, error: `${id} is already paid.` };
    s.status = "paid";
    s.receipt = `RCPT-${s.id.slice(4)}-${Date.now().toString(36).toUpperCase()}`;
    return { ok: true, settlement: s };
  }

  state() {
    const bal = this.balances();
    return {
      group: [...this.group],
      expenses: this.expenses,
      balances: Object.fromEntries(
        Object.entries(bal).map(([k, v]) => [k, v / 100])
      ),
      settlements: this.settlements,
      totalSpent: this.expenses.reduce((a, e) => a + e.amount, 0),
      allSettled: Object.keys(bal).length === 0 && this.expenses.length > 0,
    };
  }
}

module.exports = { Ledger };
