const test = require("node:test");
const assert = require("node:assert/strict");
const { parseExpense } = require("../lib/parse");

test("parses a full split-between sentence", () => {
  const r = parseExpense("Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave");
  assert.equal(r.ok, true);
  assert.equal(r.payer, "Alice");
  assert.equal(r.amount, 120);
  assert.equal(r.description, "dinner");
  assert.deepEqual(r.participants, ["Alice", "Bob", "Carol", "Dave"]);
  assert.equal(r.shares, null);
});

test("parses 'split with' and 'covered'", () => {
  const r = parseExpense("Bob covered 45 for taxi, split with Alice and Carol");
  assert.equal(r.ok, true);
  assert.equal(r.payer, "Bob");
  assert.equal(r.amount, 45);
  assert.deepEqual(r.participants, ["Alice", "Carol"]);
});

test("parses 'split N ways: ...'", () => {
  const r = parseExpense("Alice covered $90 for dinner, split 3 ways: Alice, Bob, Dave");
  assert.equal(r.ok, true);
  assert.equal(r.amount, 90);
  assert.deepEqual(r.participants, ["Alice", "Bob", "Dave"]);
});

test("parses explicit shares", () => {
  const r = parseExpense("Alice paid $100 for groceries, Bob owes $60, Carol owes $40");
  assert.equal(r.ok, true);
  assert.deepEqual(r.shares, { Bob: 60, Carol: 40 });
  assert.deepEqual(r.participants, ["Alice", "Bob", "Carol"]);
});

test("refuses a negative amount", () => {
  const r = parseExpense("Dave paid $-20 for nothing");
  assert.equal(r.ok, false);
  assert.match(r.error, /negative/i);
});

test("refuses a zero amount", () => {
  const r = parseExpense("Alice paid $0 for lunch, split between Alice and Bob");
  assert.equal(r.ok, false);
});

test("refuses when no payer can be found", () => {
  const r = parseExpense("dinner was $50, split between Alice and Bob");
  assert.equal(r.ok, false);
  assert.match(r.error, /who paid/i);
});

test("refuses when shares exceed the amount paid", () => {
  const r = parseExpense("Alice paid $50 for tickets, Bob owes $40, Carol owes $30");
  assert.equal(r.ok, false);
  assert.match(r.error, /exceed/i);
});

test("refuses an empty message", () => {
  assert.equal(parseExpense("   ").ok, false);
});
