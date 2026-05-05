/**
 * Aureliius Kernel — Core Invariant Test Suite
 *
 * Tests the 21 canonical invariants that must ALWAYS hold true.
 * If any of these tests fail, the kernel is in a compromised state.
 */

import { describe, it, expect } from "vitest";
import { AccessControl } from "../../kernel/src/policy/access_control.js";
import { ImmutabilityEnforcer } from "../../kernel/src/policy/immutability.js";
import { ProvenanceEngine } from "../../kernel/src/policy/provenance.js";
import { DriftDetector } from "../../kernel/src/policy/drift_detection.js";
import { OperatorTier, VaultZone, ImmutabilityFlag } from "../../kernel/src/types.js";

describe("Invariant I-1: No decision without provenance", () => {
  const provenance = new ProvenanceEngine();

  it("should require non-empty transformation steps", () => {
    expect(() => provenance.generate("operator_1", [], ["ac"])).toThrow(
      "PROVENANCE VIOLATION [I-1]"
    );
  });

  it("should generate valid provenance with proper inputs", () => {
    const block = provenance.generate("operator_1", ["ORCH", "AC"], ["access_control"]);
    expect(block.origin).toBe("operator_1");
    expect(block.transformation_steps.length).toBeGreaterThan(0);
  });
});

describe("Invariant I-2: Provenance is immutable", () => {
  const provenance = new ProvenanceEngine();

  it("should create a new block when extending (not mutate original)", () => {
    const original = provenance.generate("op_1", ["ORCH"], ["ac"]);
    const extended = provenance.extend(original, "DRIFT", "drift_detection");

    expect(extended.transformation_steps.length).toBe(2);
    expect(original.transformation_steps.length).toBe(1); // Original unchanged.
  });
});

describe("Invariant I-3: Provenance must be referentially complete", () => {
  const provenance = new ProvenanceEngine();

  it("should reject provenance without an origin", () => {
    expect(() => provenance.generate("", ["ORCH"], ["ac"])).toThrow(
      "PROVENANCE VIOLATION [I-3]"
    );
  });

  it("should validate that timestamp is present", () => {
    const block = provenance.generate("op_1", ["ORCH"], ["ac"]);
    expect(block.timestamp).toBeDefined();
    expect(block.timestamp.length).toBeGreaterThan(0);
  });
});

describe("Invariant I-4: Governance cannot execute", () => {
  const ac = new AccessControl();
  ac.compileFromConfig();

  it("should deny public tier from executing operations", () => {
    const decision = ac.evaluate(OperatorTier.PUBLIC, "run_recursive_loop");
    expect(decision.allowed).toBe(false);
  });
});

describe("Invariant I-5: Canon supremacy", () => {
  const immutability = new ImmutabilityEnforcer();

  it("should deny all writes to the Canon zone", () => {
    expect(() =>
      immutability.enforce({
        target_zone: VaultZone.CANON,
        artifact_id: "test_artifact",
        operation: "write",
      })
    ).toThrow("IMMUTABILITY VIOLATION [I-5]");
  });

  it("should deny modification of sealed artifacts", () => {
    expect(() =>
      immutability.enforce({
        artifact_id: "sealed_artifact",
        immutability_flag: ImmutabilityFlag.SEALED,
        operation: "modify",
      })
    ).toThrow("IMMUTABILITY VIOLATION [I-2]");
  });
});

describe("Invariant I-6: Kernel authority is bounded", () => {
  const ac = new AccessControl();
  ac.compileFromConfig();

  it("should deny unknown actions by default (fail-closed)", () => {
    const decision = ac.evaluate(OperatorTier.ORIGIN, "unknown_action");
    expect(decision.allowed).toBe(false);
  });
});

describe("Invariant I-10: Drift overrides confidence", () => {
  const drift = new DriftDetector();

  it("should detect authority escalation drift", () => {
    const report = drift.evaluate("persist_artifact", {
      operatorTier: 1,
      effective_tier: 3,
    });
    expect(report.detected).toBe(true);
    expect(report.drift_type).toBe("authority_escalation");
  });
});

describe("Invariant I-11: Drift must be explicitly represented", () => {
  const drift = new DriftDetector();

  it("should always return a DriftReport even when no drift detected", () => {
    const report = drift.evaluate("validate_artifact_coherence", {});
    expect(report).toBeDefined();
    expect(report.detected).toBe(false);
    expect(report.details).toContain("Clearance does not imply safety");
  });
});

describe("Invariant I-13: No irreversible action without human accountability", () => {
  const ac = new AccessControl();
  ac.compileFromConfig();

  it("should flag quarantine as requiring human accountability", () => {
    expect(ac.requiresHuman("quarantine_artifact")).toBe(true);
  });

  it("should flag resurrection as requiring human accountability", () => {
    expect(ac.requiresHuman("trigger_resurrection")).toBe(true);
  });
});

describe("Invariant I-14: Oversight cannot be bypassed", () => {
  const ac = new AccessControl();
  ac.compileFromConfig();

  it("should deny operator tier from performing architect-level actions", () => {
    const decision = ac.evaluate(OperatorTier.OPERATOR, "quarantine_artifact");
    expect(decision.allowed).toBe(false);
  });
});
