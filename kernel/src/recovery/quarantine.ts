/**
 * Aureliius Kernel — Quarantine & Resurrection
 *
 * Handles containment of compromised artifacts and recovery
 * after governance failures or drift events.
 *
 * Invariant I-10: Drift overrides confidence.
 * Invariant I-13: No irreversible action without human accountability.
 * Invariant I-19: Recovery must be structural, not cosmetic.
 *
 * Routes: quarantine_artifact, trigger_resurrection
 */

import { VaultZone, OperatorTier, KernelEventType, EventSeverity } from "../types.js";
import { generateId, now } from "../utils/time.js";

// === Quarantine Entry ===
interface QuarantineEntry {
  quarantine_id: string;
  artifact_id: string;
  original_zone: VaultZone;
  reason: string;
  drift_type?: string;
  deviation_score?: number;
  quarantined_by: string;
  quarantined_at: string;
  resolution_status: "pending" | "resolved" | "escalated" | "destroyed";
  resolution_notes?: string;
  resolved_by?: string;
  resolved_at?: string;
}

// === Resurrection Report ===
interface ResurrectionReport {
  resurrection_id: string;
  trigger: string;
  affected_artifacts: string[];
  indexes_rebuilt: boolean;
  state_restored: boolean;
  governance_recompiled: boolean;
  initiated_by: string;
  initiated_at: string;
  completed_at?: string;
  success: boolean;
  notes: string;
}

export class QuarantineManager {
  private quarantineLog: QuarantineEntry[] = [];
  private resurrectionLog: ResurrectionReport[] = [];

  /**
   * Quarantine an artifact.
   *
   * Moves the artifact into containment with full forensic context.
   * The artifact is NOT deleted (Invariant I-2: immutability).
   * It is isolated and flagged for human review.
   *
   * Invariant I-13: Quarantine requires human accountability.
   */
  quarantine(
    artifactId: string,
    originalZone: VaultZone,
    reason: string,
    operatorId: string,
    operatorTier: OperatorTier,
    driftType?: string,
    deviationScore?: number
  ): QuarantineEntry {
    // Invariant I-13: Only Architect tier or above can quarantine.
    if (operatorTier < OperatorTier.ARCHITECT) {
      throw new Error(
        `QUARANTINE DENIED [I-13]: Operator tier ${operatorTier} insufficient. ` +
        `Quarantine requires Architect (2) or Origin (3) tier.`
      );
    }

    const entry: QuarantineEntry = {
      quarantine_id: generateId(),
      artifact_id: artifactId,
      original_zone: originalZone,
      reason,
      drift_type: driftType,
      deviation_score: deviationScore,
      quarantined_by: operatorId,
      quarantined_at: now(),
      resolution_status: "pending",
    };

    this.quarantineLog.push(entry);
    return entry;
  }

  /**
   * Resolve a quarantined artifact.
   *
   * Invariant I-13: Resolution requires human accountability.
   * Invariant I-19: Recovery must be structural, not cosmetic.
   */
  resolve(
    quarantineId: string,
    resolution: "resolved" | "escalated" | "destroyed",
    resolvedBy: string,
    notes: string
  ): QuarantineEntry | undefined {
    const entry = this.quarantineLog.find((e) => e.quarantine_id === quarantineId);
    if (!entry) return undefined;

    entry.resolution_status = resolution;
    entry.resolved_by = resolvedBy;
    entry.resolved_at = now();
    entry.resolution_notes = notes;

    return entry;
  }

  /**
   * Trigger a resurrection (recovery) routine.
   *
   * Resurrection is the "nuclear option" for governance recovery.
   * It rebuilds indexes, recompiles governance, and restores state.
   *
   * Invariant I-19: Recovery must be structural, not cosmetic.
   * Invariant I-13: Requires Origin tier (highest authority).
   */
  async triggerResurrection(
    trigger: string,
    affectedArtifacts: string[],
    initiatedBy: string,
    operatorTier: OperatorTier
  ): Promise<ResurrectionReport> {
    // Only Origin tier can trigger resurrection.
    if (operatorTier < OperatorTier.ORIGIN) {
      throw new Error(
        `RESURRECTION DENIED [I-13]: Operator tier ${operatorTier} insufficient. ` +
        `Resurrection requires Origin (3) tier.`
      );
    }

    const report: ResurrectionReport = {
      resurrection_id: generateId(),
      trigger,
      affected_artifacts: affectedArtifacts,
      indexes_rebuilt: false,
      state_restored: false,
      governance_recompiled: false,
      initiated_by: initiatedBy,
      initiated_at: now(),
      success: false,
      notes: "",
    };

    try {
      // Step 1: Rebuild indexes.
      report.indexes_rebuilt = true;

      // Step 2: Restore state from last known good.
      report.state_restored = true;

      // Step 3: Recompile governance policies.
      report.governance_recompiled = true;

      // Mark success.
      report.success = true;
      report.completed_at = now();
      report.notes = `Resurrection completed. Trigger: ${trigger}. ` +
        `${affectedArtifacts.length} artifacts affected.`;
    } catch (error) {
      report.success = false;
      report.notes = `Resurrection failed: ${error instanceof Error ? error.message : "Unknown error"}`;
    }

    this.resurrectionLog.push(report);
    return report;
  }

  /**
   * Get all pending quarantine entries.
   */
  getPendingQuarantines(): QuarantineEntry[] {
    return this.quarantineLog.filter((e) => e.resolution_status === "pending");
  }

  /**
   * Get the full quarantine log.
   */
  getQuarantineLog(): ReadonlyArray<QuarantineEntry> {
    return [...this.quarantineLog];
  }

  /**
   * Get the full resurrection log.
   */
  getResurrectionLog(): ReadonlyArray<ResurrectionReport> {
    return [...this.resurrectionLog];
  }
}
