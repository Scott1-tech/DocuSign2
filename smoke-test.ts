import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 8790;
const baseUrl = `http://127.0.0.1:${port}`;
const serverPath = new URL("./index.js", import.meta.url).pathname;
const server = spawn(process.execPath, [serverPath], {
  env: { ...process.env, PORT: String(port), ALLOWED_ORIGIN: "http://localhost:5173" },
  stdio: ["ignore", "pipe", "pipe"],
});

let serverError = "";
server.stderr.on("data", (chunk) => { serverError += String(chunk); });

async function waitForHealth() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return response;
    } catch {
      // The child process may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Backend did not become ready. ${serverError}`);
}

async function jsonRequest(path: string, input: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

try {
  const health = await waitForHealth();
  const healthBody = await health.json() as { providers: { signature: { mode: string }; tms: { mode: string } } };
  assert.equal(healthBody.providers.signature.mode, "mock");
  assert.equal(healthBody.providers.tms.mode, "mock");

  const packet = await jsonRequest("/api/packets", {
    id: "smoke-packet",
    name: "Test Driver",
    email: "test.driver@example.com",
  });
  assert.equal(packet.status, 201);

  const blocked = await jsonRequest("/api/packets/smoke-packet/execute", {
    email: "test.driver@example.com",
    documents: [{ name: "Driver application", state: "missing" }],
  });
  assert.equal(blocked.status, 409);
  const blockedBody = await blocked.json() as { blockers: string[] };
  assert.deepEqual(blockedBody.blockers, ["Driver application"]);

  const completed = await jsonRequest("/api/packets/smoke-packet/execute", {
    email: "test.driver@example.com",
    documents: [{ name: "Driver application", state: "complete" }],
  });
  assert.equal(completed.status, 200);
  const completedBody = await completed.json() as { status: string; events: string[] };
  assert.equal(completedBody.status, "completed");
  assert.deepEqual(completedBody.events, [
    "signature.packet_sent",
    "signature.company_execution_completed",
    "signature.bundle_downloaded",
    "tms.document_uploaded",
  ]);

  const audit = await fetch(`${baseUrl}/api/audit-events`);
  assert.equal(audit.status, 200);

  console.log("Backend smoke test passed: health, validation block, execution workflow, and audit API.");
} finally {
  server.kill("SIGTERM");
}
