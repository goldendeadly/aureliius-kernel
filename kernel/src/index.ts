/**
 * Aureliius Kernel + RiskShield v1.0 — API Entry Point
 *
 * This is the public-facing API that clients connect to.
 * All requests are routed through the Orchestrator.
 *
 * Deployment: Vercel Serverless Functions
 * Framework: Hono (lightweight, edge-ready)
 */

import { Hono } from "hono";
import { Orchestrator } from "./orchestrator.js";
import { OperatorTier } from "./types.js";

const app = new Hono();
const kernel = new Orchestrator();

// === Boot the kernel on cold start ===
let booted = false;

async function ensureBoot() {
  if (!booted) {
    const result = await kernel.boot();
    if (!result.success) {
      throw new Error(`Kernel boot failed: ${result.errors.join(", ")}`);
    }
    booted = true;
  }
}

// === Health Check ===
app.get("/api/health", async (c) => {
  await ensureBoot();
  return c.json({
    status: "operational",
    kernel_version: "0.1.0",
    booted: true,
    timestamp: new Date().toISOString(),
  });
});

// === Process a governance request ===
app.post("/api/govern", async (c) => {
  await ensureBoot();

  const body = await c.req.json();

  // Extract required fields.
  const operatorId = body.operator_id as string;
  const operatorTier = (body.operator_tier as number) ?? OperatorTier.OPERATOR;
  const action = body.action as string;
  const payload = body.payload as Record<string, unknown> ?? {};

  // Validate required fields.
  if (!operatorId || !action) {
    return c.json(
      {
        error: "Missing required fields: operator_id, action.",
        status: "failed",
      },
      400
    );
  }

  // Process through the kernel orchestrator.
  const result = await kernel.processRequest(
    operatorId,
    operatorTier,
    action,
    payload
  );

  const statusCode = result.status === "completed" ? 200
    : result.status === "denied" ? 403
    : result.status === "quarantined" ? 422
    : 500;

  return c.json(result, statusCode);
});

// === Validate an artifact ===
app.post("/api/validate", async (c) => {
  await ensureBoot();

  const body = await c.req.json();
  const operatorId = body.operator_id as string || "anonymous";
  const payload = body.payload as Record<string, unknown> ?? {};

  const result = await kernel.processRequest(
    operatorId,
    OperatorTier.PUBLIC,
    "validate_artifact_coherence",
    payload
  );

  return c.json(result);
});

// === Get the event log (audit trail) ===
app.get("/api/ledger", async (c) => {
  await ensureBoot();

  const events = kernel.getEventLog();
  return c.json({
    total_events: events.length,
    events: events.slice(-100), // Return last 100 events.
  });
});

// === Get kernel state ===
app.get("/api/state", async (c) => {
  await ensureBoot();

  const state = kernel.getState().getState();
  return c.json({
    booted: state.booted,
    governance_compiled: state.governance_compiled,
    index_built: state.index_built,
    schemas_valid: state.schemas_valid,
    active_requests: state.active_requests.size,
  });
});

export default app;
