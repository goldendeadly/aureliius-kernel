/**
 * Aureliius Kernel — Route Execution Tests
 *
 * Tests the 10 V1 execution routes to ensure they follow
 * the correct chain of modules and enforce all invariants.
 */

import { describe, it, expect, beforeAll } from "vitest";
import { Orchestrator } from "../../kernel/src/orchestrator.js";
import { OperatorTier, RequestStatus } from "../../kernel/src/types.js";

describe("Route: boot_kernel", () => {
  it("should boot successfully with Architect tier", async () => {
    const kernel = new Orchestrator();
    const result = await kernel.boot();
    expect(result.success).toBe(true);
    expect(result.errors.length).toBe(0);
  });
});

describe("Route: validate_artifact_coherence", () => {
  let kernel: Orchestrator;

  beforeAll(async () => {
    kernel = new Orchestrator();
    await kernel.boot();
  });

  it("should allow public tier to validate", async () => {
    const result = await kernel.processRequest(
      "public_user",
      OperatorTier.PUBLIC,
      "validate_artifact_coherence",
      { artifact_id: "test_123" }
    );
    expect(result.status).toBe(RequestStatus.COMPLETED);
  });
});

describe("Route: retrieve_evidence_bundle", () => {
  let kernel: Orchestrator;

  beforeAll(async () => {
    kernel = new Orchestrator();
    await kernel.boot();
  });

  it("should allow operator tier to retrieve", async () => {
    const result = await kernel.processRequest(
      "operator_1",
      OperatorTier.OPERATOR,
      "retrieve_evidence_bundle",
      { artifact_ids: ["art_001"] }
    );
    expect(result.status).toBe(RequestStatus.COMPLETED);
  });

  it("should deny public tier from retrieving", async () => {
    const result = await kernel.processRequest(
      "public_user",
      OperatorTier.PUBLIC,
      "retrieve_evidence_bundle",
      {}
    );
    expect(result.status).toBe(RequestStatus.DENIED);
  });
});

describe("Route: persist_artifact", () => {
  let kernel: Orchestrator;

  beforeAll(async () => {
    kernel = new Orchestrator();
    await kernel.boot();
  });

  it("should allow operator tier to persist", async () => {
    const result = await kernel.processRequest(
      "operator_1",
      OperatorTier.OPERATOR,
      "persist_artifact",
      { content: "test content", target_zone: "execution" }
    );
    expect(result.status).toBe(RequestStatus.COMPLETED);
  });

  it("should deny public tier from persisting", async () => {
    const result = await kernel.processRequest(
      "public_user",
      OperatorTier.PUBLIC,
      "persist_artifact",
      {}
    );
    expect(result.status).toBe(RequestStatus.DENIED);
  });
});

describe("Route: quarantine_artifact", () => {
  let kernel: Orchestrator;

  beforeAll(async () => {
    kernel = new Orchestrator();
    await kernel.boot();
  });

  it("should allow architect tier to quarantine", async () => {
    const result = await kernel.processRequest(
      "architect_1",
      OperatorTier.ARCHITECT,
      "quarantine_artifact",
      { artifact_id: "compromised_001", reason: "drift detected" }
    );
    expect(result.status).toBe(RequestStatus.COMPLETED);
  });

  it("should deny operator tier from quarantining", async () => {
    const result = await kernel.processRequest(
      "operator_1",
      OperatorTier.OPERATOR,
      "quarantine_artifact",
      {}
    );
    expect(result.status).toBe(RequestStatus.DENIED);
  });
});

describe("Route: trigger_resurrection", () => {
  let kernel: Orchestrator;

  beforeAll(async () => {
    kernel = new Orchestrator();
    await kernel.boot();
  });

  it("should allow origin tier to trigger resurrection", async () => {
    const result = await kernel.processRequest(
      "origin_1",
      OperatorTier.ORIGIN,
      "trigger_resurrection",
      { trigger: "governance_failure" }
    );
    expect(result.status).toBe(RequestStatus.COMPLETED);
  });

  it("should deny architect tier from triggering resurrection", async () => {
    const result = await kernel.processRequest(
      "architect_1",
      OperatorTier.ARCHITECT,
      "trigger_resurrection",
      {}
    );
    expect(result.status).toBe(RequestStatus.DENIED);
  });
});

describe("Route: Unknown action (fail-closed)", () => {
  let kernel: Orchestrator;

  beforeAll(async () => {
    kernel = new Orchestrator();
    await kernel.boot();
  });

  it("should deny any unknown action regardless of tier", async () => {
    const result = await kernel.processRequest(
      "origin_1",
      OperatorTier.ORIGIN,
      "hack_the_system",
      {}
    );
    expect(result.status).toBe(RequestStatus.DENIED);
  });
});
