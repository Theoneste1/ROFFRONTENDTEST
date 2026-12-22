// Owner 2026-12-22: students on some mobile networks could not upload the parental form ("Cannot reach the server"):
// uploads go straight to the backend's own address, which those networks cannot reach. A direct upload that gets no
// answer is now sent once more through the website's /api proxy.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_API_UPLOAD_ORIGIN = "https://backend.example.org";
function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
globalThis.window ??= { localStorage: memoryStorage(), sessionStorage: memoryStorage() };

const opened = [];
let directFails = true;
class FakeXHR {
  constructor() { this.upload = {}; this.headers = {}; }
  open(method, url) { this.method = method; this.url = url; opened.push(url); }
  setRequestHeader(k, v) { this.headers[k] = v; }
  getAllResponseHeaders() { return "content-type: application/json\r\n"; }
  send() {
    setTimeout(() => {
      if (this.url.startsWith("https://backend.example.org") && directFails) return this.onerror?.();
      this.status = 201; this.statusText = "Created";
      this.response = new Blob([JSON.stringify({ ok: true, via: this.url })], { type: "application/json" });
      this.onload?.();
    }, 1);
  }
  abort() { this.onabort?.(); }
}
globalThis.XMLHttpRequest = FakeXHR;

const { api, uploadFallsBackToProxy } = await import("../lib/api/client.ts");
const { ApiError } = await import("../lib/api/errors.ts");

test("a direct upload that cannot reach the server is sent again through the website's /api proxy", async () => {
  opened.length = 0; directFails = true;
  const form = new FormData(); form.append("file", new Blob(["%PDF-1.4"], { type: "application/pdf" }), "form.pdf");
  const res = await api("/me/camp-invitations/abc/parental-form", { method: "POST", body: form, refresh: false });
  assert.deepEqual(opened, ["https://backend.example.org/api/v1/me/camp-invitations/abc/parental-form", "/api/v1/me/camp-invitations/abc/parental-form"]);
  assert.equal(res.via, "/api/v1/me/camp-invitations/abc/parental-form");
});

test("a direct upload that works is sent only once", async () => {
  opened.length = 0; directFails = false;
  const form = new FormData(); form.append("file", new Blob(["x"]), "a.pdf");
  await api("/me/camp-invitations/abc/parental-form", { method: "POST", body: form, refresh: false });
  assert.deepEqual(opened, ["https://backend.example.org/api/v1/me/camp-invitations/abc/parental-form"]);
});

test("only 'no answer at all' falls back; never an answer from the server, never after cancelling", () => {
  assert.equal(uploadFallsBackToProxy(new ApiError(0, "NETWORK_ERROR", "Cannot reach the server.")), true);
  assert.equal(uploadFallsBackToProxy(new ApiError(413, "FILE_TOO_LARGE", "x")), false);
  assert.equal(uploadFallsBackToProxy(new DOMException("The upload was cancelled.", "AbortError")), false);
  const c = new AbortController(); c.abort();
  assert.equal(uploadFallsBackToProxy(new ApiError(0, "NETWORK_ERROR", "x"), c.signal), false);
});
