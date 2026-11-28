/* eslint-disable @typescript-eslint/no-require-imports */
const dns = require("node:dns");
const dnsPromises = require("node:dns/promises");

// Throw on dns lookup to simulate complete offline environment
dns.lookup = function (...args) {
  const err = new Error("NETWORK_BLOCKED: dns.lookup called in offline test mode");
  err.code = "ENOTFOUND";
  const cb = args[args.length - 1];
  if (typeof cb === "function") {
    process.nextTick(() => cb(err));
    return;
  }
  throw err;
};

dnsPromises.lookup = async function () {
  const err = new Error("NETWORK_BLOCKED: dnsPromises.lookup called in offline test mode");
  err.code = "ENOTFOUND";
  throw err;
};

// Throw on global fetch if target is not localhost
const originalFetch = globalThis.fetch;
if (originalFetch) {
  globalThis.fetch = async function (input, init) {
    const urlStr = typeof input === "string" ? input : input?.url || String(input);
    try {
      const u = new URL(urlStr);
      if (u.hostname === "localhost" || u.hostname === "127.0.0.1") {
        return originalFetch(input, init);
      }
    } catch {
      // not a URL
    }
    const err = new Error(`NETWORK_BLOCKED: fetch("${urlStr}") called in offline test mode`);
    throw err;
  };
}
