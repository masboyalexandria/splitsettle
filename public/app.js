// SplitSettle web UI — talks to the JSON API in server.js.
const $ = (id) => document.getElementById(id);
const logEl = $("log");
const fmt = (n) => `$${Number(n).toFixed(2)}`;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function api(path, body) {
  const r = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return r.json();
}

function addUserMsg(text) {
  logEl.insertAdjacentHTML(
    "beforeend",
    `<div class="msg user"><div class="who">You</div><p class="text">${esc(text)}</p></div>`
  );
  logEl.scrollTop = logEl.scrollHeight;
}

function addAgentReply(result, text) {
  const steps = (result.steps || [])
    .map((s) => `<li class="${s.step === "VALIDATE" && !result.ok ? "refused" : ""}"><b>${s.step}</b> — ${esc(s.detail)}</li>`)
    .join("");
  const verdict = result.ok
    ? `<p class="text ok-msg">Done — expense recorded and the settlement plan is updated.</p>`
    : `<p class="text err">Refused: ${esc(result.error || "")}</p>`;
  logEl.insertAdjacentHTML(
    "beforeend",
    `<div class="msg agent"><div class="who">SplitSettle agent</div>
       <ul class="steps">${steps}</ul>${verdict}</div>`
  );
  logEl.scrollTop = logEl.scrollHeight;
}

function render(state) {
  $("totalSpent").textContent = state.expenses.length ? `· ${fmt(state.totalSpent)} spent in total` : "";

  const bal = $("balances");
  const entries = Object.entries(state.balances);
  bal.innerHTML = entries.length
    ? entries
        .map(
          ([n, v]) =>
            `<li><span>${esc(n)}</span><span class="${v >= 0 ? "pos" : "neg"}">${v >= 0 ? "+" : ""}${fmt(v)} ${v >= 0 ? "is owed" : "owes"}</span></li>`
        )
        .join("")
    : `<li class="empty">No balances yet — add an expense.</li>`;

  const plan = $("plan");
  const pending = state.settlements.filter((s) => s.status === "pending");
  const paid = state.settlements.filter((s) => s.status === "paid");
  let html = "";
  if (state.allSettled) {
    html += `<div class="settled-banner">All settled — every balance is $0.00.</div>`;
  }
  html += pending.length
    ? pending
        .map(
          (s) => `<li><span><b>${esc(s.from)}</b> → <b>${esc(s.to)}</b> · ${fmt(s.amount)}</span>
            <span><span class="pill pending">pending</span>
            <button class="btn secondary small" data-settle="${esc(s.id)}">Mark paid</button></span></li>`
        )
        .join("")
    : `<li class="empty">${state.expenses.length ? "Nothing to settle — everyone is even." : "No settlement plan yet."}</li>`;
  html += paid
    .map(
      (s) => `<li><span><b>${esc(s.from)}</b> → <b>${esc(s.to)}</b> · ${fmt(s.amount)}</span>
        <span class="pill paid">paid · ${esc(s.receipt || "")}</span></li>`
    )
    .join("");
  plan.innerHTML = html;

  $("expenses").innerHTML = state.expenses.length
    ? [...state.expenses].reverse()
        .map(
          (e) => `<li><span><b>${esc(e.payer)}</b> paid ${fmt(e.amount)} for “${esc(e.description)}”<br>
            <span class="muted">${esc(e.id)} · split: ${e.participants.map(esc).join(", ")}</span></span></li>`
        )
        .join("")
    : `<li class="empty">No expenses yet.</li>`;

  plan.querySelectorAll("[data-settle]").forEach((b) =>
    b.addEventListener("click", async () => {
      const r = await api("/api/settle", { id: b.dataset.settle });
      render(r.state);
    })
  );
}

async function send(text) {
  text = (text || "").trim();
  if (!text) return;
  addUserMsg(text);
  const r = await api("/api/message", { text });
  addAgentReply(r, text);
  render(r.state);
}

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("input").value;
  $("input").value = "";
  send(v);
});

document.querySelectorAll(".examples button").forEach((b) =>
  b.addEventListener("click", () => send(b.dataset.msg))
);

$("demoBtn").addEventListener("click", async () => {
  await api("/api/reset", {});
  logEl.innerHTML = "";
  for (const m of [
    "Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave",
    "Bob paid $45 for taxi, split with Alice and Carol",
    "Carol paid $60 for groceries, split between Alice, Bob, Carol and Dave",
  ]) {
    addUserMsg(m);
    const r = await api("/api/message", { text: m });
    addAgentReply(r, m);
  }
  const s = await api("/api/state");
  render(s);
});

$("resetBtn").addEventListener("click", async () => {
  await api("/api/reset", {});
  logEl.innerHTML = `<div class="msg agent"><div class="who">SplitSettle agent</div>
    <p class="text">Fresh ledger. Tell me who paid what — e.g. “Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave”.</p></div>`;
  render(await api("/api/state"));
});

// Initial state.
(async () => {
  logEl.innerHTML = `<div class="msg agent"><div class="who">SplitSettle agent</div>
    <p class="text">Hi — I settle group expenses. Just tell me who paid what in plain language and I'll work out who owes whom, using the fewest transfers possible. Try “Load demo trip” or type your own.</p></div>`;
  render(await api("/api/state"));
})();
