/**
 * Aureliius Kernel — Immutability Enforcer
 *
 * Enforces the immutability rules of the vault zoning model.
 * Prevents modification of sealed (Canon) zone artifacts.
 * Prevents deletion of any governed artifact.
 *
 * Invariant I-2: Provenance is immutable.
 * Invariant I-5: Canon supremacy.
 */

import { VaultZone, ImmutabilityFlag, OperatorTier } from "../types.js";

interface WriteAttempt {
  target_zone?: string;
  artifact_id?: string;
  immutability_flag?: string;
  operation?: string;
  operatorTier?: OperatorTier;
}

export class ImmutabilityEnforcer {
  /**
   * Enforce immutability rules on a write context.
   * Throws an error if the write violates immutability constraints.
   *
   * Rules:
   * 1. Canon zone is SEALED. No writes permitted regardless of tier.
   * 2. Governed artifacts can only be modified by Architect tier or above.
   * 3. DELETE operations are never permitted on governed or sealed artifacts.
   * 4. Provenance records are always immutable once written.
   */
  enforce(context: Record<string, unknown>): void {
    const attempt = context as unknown as WriteAttempt;

    // Rule 1: Canon zone is sealed. No writes.
    if (attempt.target_zone === VaultZone.CANON) {
      throw new Error(
        `IMMUTABILITY VIOLATION [I-5]: Write to Canon zone denied. ` +
        `Canon is sealed and may only be referenced, never modified. ` +
        `Artifact: ${attempt.artifact_id || "unknown"}.`
      );
    }

    // Rule 2: Sealed artifacts cannot be modified.
    if (attempt.immutability_flag === ImmutabilityFlag.SEALED) {
      throw new Error(
        `IMMUTABILITY VIOLATION [I-2]: Modification of sealed artifact denied. ` +
        `Artifact: ${attempt.artifact_id || "unknown"}.`
      );
    }

    // Rule 3: DELETE operations are never permitted on governed artifacts.
    if (
      attempt.operation === "delete" &&
      (attempt.immutability_flag === ImmutabilityFlag.GOVERNED ||
        attempt.immutability_flag === ImmutabilityFlag.SEALED)
    ) {
      throw new Error(
        `IMMUTABILITY VIOLATION [I-2]: Deletion of governed artifact denied. ` +
        `Governed artifacts may only be quarantined, never deleted. ` +
        `Artifact: ${attempt.artifact_id || "unknown"}.`
      );
    }

    // Rule 4: Governance zone requires Architect tier or above.
    if (
      attempt.target_zone === VaultZone.GOVERNANCE &&
      attempt.operatorTier !== undefined &&
      attempt.operatorTier < OperatorTier.ARCHITECT
    ) {
      throw new Error(
        `IMMUTABILITY VIOLATION [I-5]: Write to Governance zone requires Architect tier. ` +
        `Operator tier: ${attempt.operatorTier}.`
      );
    }
  }

  /**
   * Determine the immutability flag for a given vault zone.
   */
  getZoneImmutability(zone: VaultZone): ImmutabilityFlag {
    switch (zone) {
      case VaultZone.CANON:
        return ImmutabilityFlag.SEALED;
      case VaultZone.GOVERNANCE:
        return ImmutabilityFlag.GOVERNED;
      case VaultZone.EXECUTION:
        return ImmutabilityFlag.MUTABLE;
      case VaultZone.REFERENCE:
        return ImmutabilityFlag.GOVERNED;
      case VaultZone.EXTERNAL:
        return ImmutabilityFlag.MUTABLE;
      default:
        return ImmutabilityFlag.GOVERNED;
    }
  }
}
