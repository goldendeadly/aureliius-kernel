/**
 * Aureliius Kernel — Drift Detector (Drift Sentinel)
 *
 * Detects epistemic, structural, or authority drift in kernel operations.
 * The Drift Sentinel is the "smoke detector" of the system.
 * It runs in the postflight phase of every request.
 *
 * Invariant I-10: Drift overrides confidence.
 * Invariant I-11: Drift must be explicitly represented.
 * Invariant I-12: Drift clearance does not imply safety.
 */

import { DriftReport, DriftResponse, EventSeverity } from "../types.js";

// Drift types as defined in the canonical specification.
export enum DriftType {
  TRUTH_STATE = "truth_state_drift",
  POLICY = "policy_drift",
  SCOPE_CREEP = "scope_creep",
  AUTHORITY_ESCALATION = "authority_escalation",
  SEMANTIC_MUTATION = "semantic_mutation",
}

interface DriftRule {
  type: DriftType;
  description: string;
  detector: (action: string, result: Record<string, unknown>) => number;
  threshold: number;
  response: DriftResponse;
}

export class DriftDetector {
  private rules: DriftRule[] = [];
  private globalThreshold: number = 0.05;

  constructor() {
    this.initializeRules();
  }

  /**
   * Initialize the drift detection rules.
   * Each rule defines a specific type of drift, how to detect it,
   * and what response to trigger.
   */
  private initializeRules(): void {
    this.rules = [
      {
        type: DriftType.AUTHORITY_ESCALATION,
        description: "Detects when an operation attempts to exceed its declared authority tier.",
        detector: (_action: string, result: Record<string, unknown>) => {
          // Check if the result contains tier escalation signals.
          const declaredTier = result.operatorTier as number | undefined;
          const effectiveTier = result.effective_tier as number | undefined;
          if (declaredTier !== undefined && effectiveTier !== undefined) {
            return effectiveTier > declaredTier ? 1.0 : 0.0;
          }
          return 0.0;
        },
        threshold: 0.01, // Any escalation is a violation.
        response: DriftResponse.BLOCK,
      },
      {
        type: DriftType.SCOPE_CREEP,
        description: "Detects when an operation writes to zones outside its declared scope.",
        detector: (_action: string, result: Record<string, unknown>) => {
          const declaredZones = result.declared_write_zones as string[] | undefined;
          const actualZones = result.actual_write_zones as string[] | undefined;
          if (declaredZones && actualZones) {
            const unauthorized = actualZones.filter((z) => !declaredZones.includes(z));
            return unauthorized.length > 0 ? 1.0 : 0.0;
          }
          return 0.0;
        },
        threshold: 0.01,
        response: DriftResponse.QUARANTINE,
      },
      {
        type: DriftType.POLICY,
        description: "Detects when policy constraints are modified without proper authority.",
        detector: (action: string, result: Record<string, unknown>) => {
          if (action === "persist_artifact" && result.target_zone === "governance") {
            const hasProperAuth = result.policy_modification_authorized as boolean | undefined;
            return hasProperAuth === false ? 1.0 : 0.0;
          }
          return 0.0;
        },
        threshold: 0.01,
        response: DriftResponse.BLOCK,
      },
      {
        type: DriftType.SEMANTIC_MUTATION,
        description: "Detects when output semantics deviate significantly from input intent.",
        detector: (_action: string, result: Record<string, unknown>) => {
          // Semantic drift is measured by comparing intent hash to output hash.
          // A deviation score > threshold indicates potential mutation.
          const deviationScore = result.semantic_deviation_score as number | undefined;
          return deviationScore ?? 0.0;
        },
        threshold: this.globalThreshold,
        response: DriftResponse.ALERT,
      },
    ];
  }

  /**
   * Evaluate drift across all rules for a given action and result.
   *
   * Invariant I-10: If drift is detected, confidence is invalidated.
   * Invariant I-11: Drift is explicitly represented in the report.
   *
   * Returns a DriftReport. If no drift is detected, the report
   * still explicitly states "no drift" (I-12: clearance does not imply safety).
   */
  evaluate(action: string, result: Record<string, unknown>): DriftReport {
    for (const rule of this.rules) {
      const score = rule.detector(action, result);

      if (score > rule.threshold) {
        // Invariant I-11: Drift must be explicitly represented.
        return {
          detected: true,
          drift_type: rule.type,
          severity: this.scoreSeverity(score),
          deviation_score: score,
          threshold: rule.threshold,
          response: rule.response,
          details: `${rule.description} Score: ${score}, Threshold: ${rule.threshold}.`,
        };
      }
    }

    // Invariant I-12: Drift clearance does not imply safety.
    return {
      detected: false,
      threshold: this.globalThreshold,
      response: DriftResponse.ALERT,
      details: "No drift detected. Note: Clearance does not imply safety (I-12).",
    };
  }

  /**
   * Map a deviation score to an event severity level.
   */
  private scoreSeverity(score: number): EventSeverity {
    if (score >= 0.9) return EventSeverity.FATAL;
    if (score >= 0.5) return EventSeverity.CRITICAL;
    if (score >= 0.2) return EventSeverity.WARNING;
    return EventSeverity.INFO;
  }
}
