// SplitSettle — settlement engine.
// From a list of expenses, compute each person's net balance and the
// smallest set of transfers that settles everybody to zero.
// Balances are in cents internally to avoid floating-point drift.

function toCents(n) {
  return Math.round(n * 100);
}

function fromCents(c) {
  return c / 100;
}

// expense: { payer, amount, participants, shares? }
//   shares (optional): { Name: amount } — explicit amounts owed; the payer
//   covers amount - sum(shares). Without shares the cost is split equally.
function computeBalances(expenses) {
  const bal = {}; // name -> cents (positive = is owed money)
  for (const e of expenses) {
    const total = toCents(e.amount);
    const people = e.participants;
    const owed = {};
    if (e.shares) {
      let accounted = 0;
      for (const [name, v] of Object.entries(e.shares)) {
        owed[name] = toCents(v);
        accounted += owed[name];
      }
      owed[e.payer] = total - accounted; // payer covers the remainder
    } else {
      const share = Math.floor(total / people.length);
      const remainder = total - share * people.length;
      people.forEach((p, i) => {
        owed[p] = share + (i === 0 ? remainder : 0); // leftover cents to first person
      });
    }
    for (const [name, cents] of Object.entries(owed)) {
      bal[name] = (bal[name] || 0) - cents;
    }
    bal[e.payer] = (bal[e.payer] || 0) + total;
  }
  // Drop exact-zero entries.
  for (const k of Object.keys(bal)) if (bal[k] === 0) delete bal[k];
  return bal;
}

// Greedy minimal-transfer plan: largest debtor pays largest creditor.
// This yields at most (n-1) transfers for n people with nonzero balances.
function planSettlements(balances) {
  const creditors = [];
  const debtors = [];
  for (const [name, cents] of Object.entries(balances)) {
    if (cents > 0) creditors.push({ name, cents });
    else if (cents < 0) debtors.push({ name, cents: -cents });
  }
  creditors.sort((a, b) => b.cents - a.cents);
  debtors.sort((a, b) => b.cents - a.cents);
  const plan = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = Math.min(d.cents, c.cents);
    plan.push({ from: d.name, to: c.name, cents: pay, amount: fromCents(pay) });
    d.cents -= pay;
    c.cents -= pay;
    if (d.cents === 0) i++;
    if (c.cents === 0) j++;
  }
  return plan;
}

module.exports = { computeBalances, planSettlements, toCents, fromCents };
