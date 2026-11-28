// SplitSettle — natural-language expense parser.
// Turns a plain sentence into a structured expense:
//   "Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave"
//   -> { payer: "Alice", amount: 120, description: "dinner",
//        participants: ["Alice","Bob","Carol","Dave"], shares: null }
// Explicit shares are also understood:
//   "Alice paid $100 for groceries, Bob owes $60, Carol owes $40"
//   -> { ..., shares: { Bob: 60, Carol: 40 } }  (payer covers the rest)

const NAME = "[A-Z][a-z]+(?: [A-Z][a-z]+)?";

function title(name) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function splitNames(raw) {
  return raw
    .split(/,|\band\b|&|\+/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(title);
}

function parseExpense(text) {
  const input = String(text || "").trim();
  if (!input) return { ok: false, error: "Empty message — tell me who paid what, e.g. 'Alice paid $120 for dinner'." };

  // --- payer: "<Name> paid|covered|spent|bought ..." ---
  const payerMatch = input.match(
    new RegExp(`^\\s*(${NAME})\\s+(?:paid|covered|spent|bought|fronted)`, "i")
  );
  if (!payerMatch) {
    return {
      ok: false,
      error:
        "I couldn't tell who paid. Start with a name, e.g. 'Alice paid $120 for dinner, split between Alice, Bob and Carol'.",
    };
  }
  const payer = title(payerMatch[1]);

  // --- amount: first $/number after the payer verb ---
  const afterPayer = input.slice(payerMatch[0].length);
  if (/-\s*\$?\s*[\d,]+/.test(afterPayer)) {
    return { ok: false, error: "Amount can't be negative — expenses are money paid out, not taken back." };
  }
  const amountMatch = afterPayer.match(/\$?\s*([\d,]+(?:\.\d{1,2})?)/);
  if (!amountMatch) {
    return { ok: false, error: `I couldn't find an amount in "${input}". Add one, e.g. '${payer} paid $50 for taxi'.` };
  }
  const amount = parseFloat(amountMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: `Amount must be more than zero — got "${amountMatch[0].trim()}".` };
  }

  // --- description: "for <thing>" (up to a comma / split clause / dash) ---
  let description = "expense";
  const forMatch = input.match(/\bfor\s+([^,;]+?)(?=\s*(?:,|\bsplit\b|—|–|-|\s*$))/i);
  if (forMatch) description = forMatch[1].trim().replace(/\s+/g, " ");

  // --- explicit shares: "<Name> owes $X" (can repeat) ---
  const shares = {};
  const owesRe = new RegExp(`(${NAME})\\s+owes?\\s+\\$?\\s*([\\d,]+(?:\\.\\d{1,2})?)`, "gi");
  let m;
  while ((m = owesRe.exec(input)) !== null) {
    shares[title(m[1])] = parseFloat(m[2].replace(/,/g, ""));
  }
  const hasShares = Object.keys(shares).length > 0;

  // --- participants: "split between/with/among ..." or "split N ways: ..." ---
  let participants = null;
  const splitMatch = input.match(
    /\bsplit\s+(?:between|with|among|across)\s+([^.;]+?)(?=\s*(?:,?\s*(?:and\s+)?\w+\s+owes\b|$))/i
  );
  const waysMatch = input.match(/\bsplit\s+(\d+)\s+ways?\s*:\s*([^.;]+)/i);
  if (waysMatch) {
    participants = splitNames(waysMatch[2]);
  } else if (splitMatch) {
    participants = splitNames(splitMatch[1]);
  }

  if (hasShares) {
    const shareTotal = Object.values(shares).reduce((a, b) => a + b, 0);
    if (shareTotal > amount + 0.005) {
      return {
        ok: false,
        error: `Shares add up to $${shareTotal.toFixed(2)} but ${payer} only paid $${amount.toFixed(2)} — the shares can't exceed the amount paid.`,
      };
    }
    // Participants = payer + everyone with an explicit share.
    participants = [...new Set([payer, ...Object.keys(shares)])];
  }

  return { ok: true, payer, amount, description, participants, shares: hasShares ? shares : null, raw: input };
}

module.exports = { parseExpense };
