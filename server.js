// SplitSettle — tiny zero-dependency HTTP server.
// Serves the web UI and a JSON API for the agent.
//   node server.js [port]     (default 4173)

const http = require("http");
const fs = require("fs");
const path = require("path");
const { Agent } = require("./lib/agent");

const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const agent = new Agent();
const PUBLIC = path.join(__dirname, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
};

function send(res, code, body, type = "application/json; charset=utf-8") {
  res.writeHead(code, { "Content-Type": type });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/api/state") {
    return send(res, 200, JSON.stringify({ ...agent.ledger.state(), log: agent.log }));
  }
  if (req.method === "POST" && url.pathname === "/api/message") {
    const body = await readBody(req);
    return send(res, 200, JSON.stringify(agent.handleMessage(body.text || "")));
  }
  if (req.method === "POST" && url.pathname === "/api/settle") {
    const body = await readBody(req);
    return send(res, 200, JSON.stringify(agent.markPaid(body.id || "")));
  }
  if (req.method === "POST" && url.pathname === "/api/reset") {
    agent.reset();
    return send(res, 200, JSON.stringify({ ok: true, state: agent.ledger.state() }));
  }

  // Static files (default: index.html).
  let file = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(PUBLIC, file));
  if (!filePath.startsWith(PUBLIC) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return send(res, 404, "Not found", "text/plain");
  }
  send(res, 200, fs.readFileSync(filePath), MIME[path.extname(filePath)] || "application/octet-stream");
});

server.listen(PORT, () => {
  console.log(`SplitSettle running at http://localhost:${PORT}`);
  console.log("Type expenses in plain language, e.g. 'Alice paid $120 for dinner, split between Alice, Bob, Carol and Dave'");
});
