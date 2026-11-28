const test = require("node:test");
const assert = require("node:assert/strict");
const { computeBalances, planSettlements } = require("../lib/settle");

// The scripted demo scenario (verified by hand):
//   1. Alice $120 dinner /4  -> Alice +90, Bob -30, Carol -30, Dave -30
//   2. Bob   $45  taxi  /3  -> Alice +75, Bob 0,   Carol -45, Dave -30
//   3. Carol $60  groc. /4  -> Alice +60, Bob -15, Carol 0,   Dave -45
const DEMO = [
  { payer: "Alice", amount: 120, participants: ["Alice", "Bob", "Carol", "Dave"] },
  { payer: "Bob", amount: 45, participants: ["Bob", "Alice", "Carol"] },
  { payer: "Carol", amount: 60, participants: ["Alice", "Bob", "Carol", "Dave"] },
];

test("demo scenario balances are exact", () => {
  const bal = computeBalances(DEMO);
  assert.deepEqual(bal, { Alice: 6000, Bob: -1500, Dave: -4500 });
});

test("balances always sum to zero", () => {
  const bal = computeBalances(DEMO);
  assert.equal(Object.values(bal).reduce((a, b) => a + b, 0), 0);
});

test("settlement plan is minimal: 2 transfers for the demo", () => {
  const plan = planSettlements(computeBalances(DEMO));
  assert.equal(plan.length, 2);
  assert.deepEqual(
    plan.map((p) => [p.from, p.to, p.amount]),
    [
      ["Dave", "Alice", 45],
      ["Bob", "Alice", 15],
    ]
  );
});

test("plan settles everyone to zero", () => {
  const bal = computeBalances(DEMO);
  const plan = planSettlements(bal);
  const after = { ...bal };
  for (const p of plan) {
    after[p.from] += p.cents;
    after[p.to] -= p.cents;
  }
  assert.ok(Object.values(after).every((v) => v === 0));
});

test("equal split handles leftover cents without losing money", () => {
  const bal = computeBalances([{ payer: "Alice", amount: 10, participants: ["Alice", "Bob", "Carol"] }]);
  // $10 / 3 = $3.33 + $3.33 + $3.34 (remainder to first person)
  assert.equal(Object.values(bal).reduce((a, b) => a + b, 0), 0);
  assert.deepEqual(bal, { Alice: 666, Bob: -333, Carol: -333 });
});

test("explicit shares: payer covers the remainder", () => {
  const bal = computeBalances([
    { payer: "Alice", amount: 100, participants: ["Alice", "Bob", "Carol"], shares: { Bob: 60, Carol: 40 } },
  ]);
  // Alice paid 100, owes 0 of it herself; Bob -60, Carol -40, Alice +100.
  assert.deepEqual(bal, { Alice: 10000, Bob: -6000, Carol: -4000 });
});

test("empty expense list settles to nothing", () => {
  assert.deepEqual(computeBalances([]), {});
  assert.deepEqual(planSettlements({}), []);
});
