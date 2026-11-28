const test = require("node:test");
const assert = require("node:assert/strict");
const { Agent } = require("../lib/agent");

function demoAgent() {
  const a = new Agent();
  a.handleMessage("Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave");
  a.handleMessage("Bob paid $45 for taxi, split with Alice and Carol");
  a.handleMessage("Carol paid $60 for groceries, split between Alice, Bob, Carol and Dave");
  return a;
}

test("agent runs the full demo: 3 expenses, 2-transfer plan", () => {
  const a = demoAgent();
  const s = a.ledger.state();
  assert.equal(s.expenses.length, 3);
  assert.equal(s.settlements.length, 2);
  assert.deepEqual(s.balances, { Alice: 60, Bob: -15, Dave: -45 });
  assert.equal(s.totalSpent, 225);
});

test("agent trace shows the five reasoning steps in order", () => {
  const a = new Agent();
  const r = a.handleMessage("Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave");
  assert.equal(r.ok, true);
  // Extra VALIDATE notes (e.g. "new to the group") may appear; the five
  // core steps must occur in order.
  const steps = r.steps.map((s) => s.step);
  const core = ["UNDERSTAND", "VALIDATE", "PLAN", "ACT", "VERIFY"];
  let idx = -1;
  for (const c of core) {
    const next = steps.indexOf(c, idx + 1);
    assert.ok(next > idx, `missing step ${c} in ${steps.join(",")}`);
    idx = next;
  }
});

test("agent refuses a negative amount and records nothing", () => {
  const a = demoAgent();
  const before = a.ledger.state().expenses.length;
  const r = a.handleMessage("Dave paid $-20 for nothing");
  assert.equal(r.ok, false);
  assert.equal(a.ledger.state().expenses.length, before);
});

test("agent refuses a one-person split", () => {
  const a = new Agent();
  const r = a.handleMessage("Alice paid $50 for lunch, split between Alice");
  assert.equal(r.ok, false);
  assert.match(r.error, /at least 2/i);
});

test("agent refuses an unparseable message and records nothing", () => {
  const a = new Agent();
  const r = a.handleMessage("hello there");
  assert.equal(r.ok, false);
  assert.equal(a.ledger.state().expenses.length, 0);
});

test("marking every settlement paid leaves all balances at zero", () => {
  const a = demoAgent();
  for (const s of [...a.ledger.state().settlements]) {
    const r = a.markPaid(s.id);
    assert.equal(r.ok, true);
    assert.match(r.settlement.receipt, /^RCPT-/);
  }
  const s = a.ledger.state();
  assert.equal(s.allSettled, true);
  assert.deepEqual(s.balances, {});
});

test("marking an unknown settlement fails cleanly", () => {
  const a = demoAgent();
  assert.equal(a.markPaid("STL-999").ok, false);
});

test("reset clears the ledger", () => {
  const a = demoAgent();
  a.reset();
  assert.deepEqual(a.ledger.state().expenses, []);
  assert.deepEqual(a.ledger.state().group, []);
});
