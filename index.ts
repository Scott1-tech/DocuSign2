import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { signatureProvider, tmsProvider, type ExecutionDocument } from "./providers.js";

type Variables = { requestId: string };
const app = new Hono<{ Variables: Variables }>();
const port = Number(process.env.PORT ?? 8787);
const allowedOrigin = process.env.ALLOWED_ORIGIN ?? "http://localhost:5173";
const apiKey = process.env.APP_API_KEY;

const packetStore = new Map<string, { id: string; name: string; email: string; createdAt: string }>();
const eventStore: Array<{ requestId: string; packetId: string; action: string; at: string }> = [];

app.use("*", secureHeaders());
app.use("/api/*", cors({ origin: allowedOrigin, allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["Content-Type", "X-App-Api-Key"] }));
app.use("/api/*", async (context, next) => {
  const requestId = crypto.randomUUID();
  context.set("requestId", requestId);
  context.header("X-Request-Id", requestId);
  if (apiKey && context.req.path !== "/api/health" && context.req.header("x-app-api-key") !== apiKey) {
    return context.json({ error: "Unauthorized", requestId }, 401);
  }
  await next();
});

app.get("/api/health", (context) => context.json({
  status: "ok",
  environment: "prototype",
  providers: {
    signature: { name: signatureProvider.name, mode: signatureProvider.mode },
    tms: { name: tmsProvider.name, mode: tmsProvider.mode },
  },
  timestamp: new Date().toISOString(),
}));

app.post("/api/packets", async (context) => {
  const body = await context.req.json<{ id?: string; name?: string; email?: string }>();
  if (!body.id || !body.name || !body.email?.includes("@")) {
    return context.json({ error: "Valid packet ID, name and email are required." }, 400);
  }
  const packet = { id: body.id, name: body.name, email: body.email, createdAt: new Date().toISOString() };
  packetStore.set(packet.id, packet);
  eventStore.push({ requestId: context.get("requestId"), packetId: packet.id, action: "packet.created", at: packet.createdAt });
  return context.json({ packet }, 201);
});

app.post("/api/packets/:packetId/documents", async (context) => {
  const packetId = context.req.param("packetId");
  const body = await context.req.json<{ filename?: string; category?: string }>();
  if (!body.filename || !body.category) return context.json({ error: "Filename and category are required." }, 400);
  eventStore.push({ requestId: context.get("requestId"), packetId, action: "document.added", at: new Date().toISOString() });
  return context.json({ document: { id: crypto.randomUUID(), packetId, filename: body.filename, category: body.category, status: "review" } }, 201);
});

app.post("/api/packets/:packetId/execute", async (context) => {
  const packetId = context.req.param("packetId");
  const body = await context.req.json<{ email?: string; documents?: ExecutionDocument[] }>();
  if (!body.email || !Array.isArray(body.documents)) return context.json({ error: "Email and documents are required." }, 400);
  const blockers = body.documents.filter((document) => document.state !== "complete").map((document) => document.name);
  if (blockers.length) return context.json({ error: "Packet failed automatic execution rules.", blockers }, 409);

  const events: string[] = [];
  const { envelopeId } = await signatureProvider.sendPacket(packetId);
  events.push("signature.packet_sent");
  await signatureProvider.executeCompanySignature(envelopeId);
  events.push("signature.company_execution_completed");
  const bundle = await signatureProvider.downloadCompletionBundle(envelopeId);
  events.push("signature.bundle_downloaded");
  const { driverId } = await tmsProvider.findDriver(body.email);
  const upload = await tmsProvider.uploadDriverDocument({ driverId, category: "Company agreement", filename: bundle.filename });
  events.push("tms.document_uploaded");

  const completedAt = new Date().toISOString();
  eventStore.push({ requestId: context.get("requestId"), packetId, action: "automation.completed", at: completedAt });
  return context.json({ status: "completed", packetId, envelopeId, driverId, documentId: upload.documentId, events, completedAt });
});

app.post("/api/integrations/:provider/test", async (context) => {
  const provider = context.req.param("provider").toLowerCase();
  if (!["docusign", "datatruck"].includes(provider)) return context.json({ error: "Unknown provider." }, 404);
  await new Promise((resolve) => setTimeout(resolve, 250));
  return context.json({ provider, status: "ok", mode: "mock", checkedAt: new Date().toISOString() });
});

app.get("/api/audit-events", (context) => context.json({ events: eventStore.slice(-100).reverse() }));

app.onError((error, context) => {
  console.error(error);
  return context.json({ error: "Internal server error", requestId: context.get("requestId") }, 500);
});

serve({ fetch: app.fetch, port }, () => {
  console.log(`Driver Compliance backend listening on port ${port} in mock mode.`);
});
