/**
 * Egress recorder for the native-runtime check. Preload into the production
 * server (`NODE_OPTIONS="--require ./scripts/verify/egress-guard.cjs"`) and
 * every outbound connection's host is appended to $EGRESS_LOG as JSON lines.
 * It observes only; it never blocks or alters a request. Development tool,
 * never deployed.
 */
const fs = require("node:fs");
const net = require("node:net");
const tls = require("node:tls");
const http = require("node:http");
const https = require("node:https");

const LOG = process.env.EGRESS_LOG;
function record(kind, host, port) {
  if (!LOG || !host) return;
  try {
    fs.appendFileSync(LOG, JSON.stringify({ kind, host: String(host), port: port ? Number(port) : null, at: Date.now() }) + "\n");
  } catch {}
}
function hostOf(args) {
  const a = args[0];
  if (typeof a === "string") {
    try { const u = new URL(a); return [u.hostname, u.port]; } catch { return [a, args[1]]; }
  }
  if (a instanceof URL) return [a.hostname, a.port];
  if (a && typeof a === "object") return [a.hostname || a.host || a.servername, a.port];
  if (typeof a === "number") return [args[1] || "localhost", a];
  return [null, null];
}
// Load marker: the checker refuses to pass without it (a recorder that
// silently failed to load would otherwise look like "no connections").
record("loaded", `pid:${process.pid}`, null);

// Socket.prototype.connect catches drivers that build sockets directly
// (pg: new net.Socket().connect(port, host)).
const socketConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const a = args[0];
  if (a && typeof a === "object" && !Array.isArray(a)) {
    if (a.path) record("ipc", a.path, null);
    else record("tcp", a.host || "localhost", a.port);
  } else if (typeof a === "number" || (typeof a === "string" && /^\d+$/.test(a))) {
    record("tcp", typeof args[1] === "string" ? args[1] : "localhost", a);
  } else if (typeof a === "string") {
    record("ipc", a, null);
  }
  return socketConnect.apply(this, args);
};

for (const [mod, name] of [[net, "connect"], [net, "createConnection"], [tls, "connect"]]) {
  const orig = mod[name];
  mod[name] = function (...args) { const [h, p] = hostOf(args); record(`${mod === tls ? "tls" : "tcp"}`, h, p); return orig.apply(this, args); };
}
for (const mod of [http, https]) {
  for (const name of ["request", "get"]) {
    const orig = mod[name];
    mod[name] = function (...args) { const [h, p] = hostOf(args); record(mod === https ? "https" : "http", h, p); return orig.apply(this, args); };
  }
}
if (typeof globalThis.fetch === "function") {
  const orig = globalThis.fetch;
  globalThis.fetch = function (input, init) {
    try { const u = new URL(typeof input === "string" ? input : input.url ?? String(input)); record("fetch", u.hostname, u.port); } catch {}
    return orig.call(this, input, init);
  };
}
