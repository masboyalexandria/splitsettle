// SplitSettle — scripted terminal demo (also used to capture real output
// for the demo video). Runs the agent through a realistic group trip:
// three expenses, one refused bad request, then settles everything.
//   node cli.js

const { Agent, fmt } = require("./lib/agent");

const agent = new Agent();
const lines = [];
const out = (s = "") => {
  lines.push(s);
  console.log(s);
};

out("SplitSettle — AI agent that settles group expenses from plain language");
out("=".repeat(72));

const messages = [
  "Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave",
  "Bob paid $45 for taxi, split with Alice and Carol",
  "Carol paid $60 for groceries, split between Alice, Bob, Carol and Dave",
  "Dave paid $-20 for nothing", // invalid — the agent must refuse, not guess
];

for (const msg of messages) {
  out("");
  out(`> ${msg}`);
  const r = agent.handleMessage(msg);
  for (const s of r.steps) out(`  [${s.step}] ${s.detail}`);
  if (!r.ok) out(`  => REFUSED: ${r.error}`);
}

out("");
out("-".repeat(72));
out("BALANCES (positive = is owed money)");
for (const [name, v] of Object.entries(agent.ledger.state().balances)) {
  out(`  ${name.padEnd(7)} ${v >= 0 ? "+" : ""}${fmt(v)}`);
}
out("");
out("MINIMAL SETTLEMENT PLAN");
for (const s of agent.ledger.state().settlements) {
  out(`  ${s.id}: ${s.from} -> ${s.to}  ${fmt(s.amount)}  [${s.status}]`);
}

out("");
out("-".repeat(72));
out("SETTLING — marking every transfer paid:");
while (true) {
  const pending = agent.ledger.state().settlements.filter((s) => s.status === "pending");
  if (!pending.length) break;
  const s = pending[0];
  const r = agent.markPaid(s.id);
  out(`  ${s.id} ${s.from} -> ${s.to} ${fmt(s.amount)}  receipt ${r.settlement.receipt}`);
}
const final = agent.ledger.state();
out("");
out(final.allSettled
  ? "ALL SETTLED — every balance is $0.00. Total spent on the trip: " + fmt(final.totalSpent)
  : "Still open balances remain: " + JSON.stringify(final.balances));

if (process.argv.includes("--save")) {
  require("fs").writeFileSync(require("path").join(__dirname, "demo", "cli-demo.out"), lines.join("\n") + "\n");
}
