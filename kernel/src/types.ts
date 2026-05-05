/**
 * Aureliius Kernel + RiskShield v1.0
 * Core Type Definitions
 *
 * These types are the structural contracts of the system.
 * They enforce the canonical invariants at the type level.
 */

// === Authority Tiers ===
export enum OperatorTier {
  PUBLIC = 0,
  OPERATOR = 1,
  ARCHITECT = 2,
  ORIGIN = 3,
}

// === Vault Zones ===
export enum VaultZone {
  CANON = "canon",
  GOVERNANCE = "governance",
  EXECUTION = "execution",
  REFERENCE = "reference",
  EXTERNAL = "external",
}

// === Immutability Flags ===
export enum ImmutabilityFlag {
  SEALED = "sealed",
  GOVERNED = "governed",
  MUTABLE = "mutable",
}

// === Request Status ===
export enum RequestStatus {
  PENDING = "pending",
  AUTHORIZED = "authorized",
  DENIED = "denied",
  COMPLETED = "completed",
  QUARANTINED = "quarantined",
  FAILED = "failed",
}

// === Event Severity ===
export enum EventSeverity {
  INFO = "info",
  WARNING = "warning",
  CRITICAL = "critical",
  FATAL = "fatal",
}

// === Event Types ===
export enum KernelEventType {
  BOOT = "boot",
  REQUEST = "request",
  DRIFT_DETECTED = "drift_detected",
  QUARANTINE = "quarantine",
  OVERRIDE = "override",
  REFUSAL = "refusal",
  RESURRECTION = "resurrection",
  POLICY_VIOLATION = "policy_violation",
  PROVENANCE_WRITE = "provenance_write",
}

// === Drift Response ===
export enum DriftResponse {
  ALERT = "alert",
  QUARANTINE = "quarantine",
  BLOCK = "block",
  ESCALATE = "escalate",
  REQUIRE_HUMAN = "require_human",
}

// === Core Data Structures ===

export interface ProvenanceBlock {
  origin: string;
  derivation_chain: string[];
  transformation_steps: string[];
  policy_checks_passed: string[];
  timestamp: string;
}

export interface ArtifactRecord {
  artifact_id: string;
  artifact_type: string;
  source_artifact_ids?: string[];
  created_by: string;
  operator_tier: OperatorTier;
  access_scope: string;
  immutability_flag: ImmutabilityFlag;
  provenance_block: ProvenanceBlock;
  timestamp: string;
  content_hash: string;
}

export interface RequestRecord {
  request_id: string;
  operator_id: string;
  operator_tier: OperatorTier;
  permissions_snapshot: Record<string, boolean>;
  requested_action: string;
  execution_route: string[];
  evidence_bundle_ids: string[];
  generated_artifact_ids: string[];
  status: RequestStatus;
  timestamp: string;
}

export interface KernelEvent {
  event_id: string;
  event_type: KernelEventType;
  severity: EventSeverity;
  context: Record<string, unknown>;
  operator_id?: string;
  route?: string;
  timestamp: string;
}

// === Kernel State ===

export interface KernelState {
  booted: boolean;
  governance_compiled: boolean;
  index_built: boolean;
  schemas_valid: boolean;
  active_requests: Map<string, RequestRecord>;
  event_log: KernelEvent[];
}

// === Execution Route Definition ===

export interface ExecutionRoute {
  name: string;
  intent: string;
  chain: string[];
  writes: string[];
}

// === Policy Decision ===

export interface PolicyDecision {
  allowed: boolean;
  reason: string;
  invariants_checked: string[];
  tier_required: OperatorTier;
  tier_provided: OperatorTier;
}

// === Drift Report ===

export interface DriftReport {
  detected: boolean;
  drift_type?: string;
  severity?: EventSeverity;
  deviation_score?: number;
  threshold: number;
  response: DriftResponse;
  details?: string;
}
