/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Loaded into the fuzzed server before Next starts. Nothing may leave this
 * machine: OpenAI is answered here, any other outside address is refused.
 */
const net = require("node:net");
const LOCAL = new Set(["127.0.0.1", "localhost", "::1", "[::1]", "0.0.0.0"]);
const realFetch = globalThis.fetch;

/** The judge's reply depends on the answer, so tests can ask for each kind. */
function judge(body) {
  const answer = JSON.parse(body).messages.at(-1).content;
  const content = answer.includes("GARBLED")
    ? "not json"
    : JSON.stringify({ verdict: answer.includes("naloxone") ? "correct" : "incorrect" });
  return Response.json({ choices: [{ message: { content } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
}

globalThis.fetch = async function fetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (LOCAL.has(url.hostname)) return realFetch(input, init);
  if (url.hostname === "api.openai.com") return judge(init.body);
  throw new Error(`fuzz: refused a request to ${url.hostname}`);
};

// Whatever doesn't use fetch (mail clients, for one) still opens a socket.
const realConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function connect(...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = options && typeof options === "object" ? options.host : undefined;
  if (host && !LOCAL.has(host)) throw new Error(`fuzz: refused a connection to ${host}`);
  return realConnect.apply(this, args);
};
