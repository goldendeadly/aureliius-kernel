/**
 * Aureliius Kernel — Validation Utilities
 *
 * Provides schema validation for all kernel data structures.
 * Uses Zod for runtime type checking and enforcement.
 *
 * Invariant I-7: Decision classification is exclusive.
 * Invariant I-8: Indeterminate is a first-class outcome.
 */

import { z } from "zod";
import { OperatorTier, ImmutabilityFlag, RequestStatus, VaultZone } from "../types.js";

// === Provenance Block Validator ===
export const ProvenanceBlockSchema = z.object({
  origin: z.string().min(1),
  derivation_chain: z.array(z.string()),
  transformation_steps: z.array(z.string()),
  policy_checks_passed: z.array(z.string()),
  timestamp: z.string().datetime(),
});

// === Artifact Record Validator ===
export const ArtifactRecordSchema = z.object({
  artifact_id: z.string().min(1),
  artifact_type: z.string().min(1),
  source_artifact_ids: z.array(z.string()).optional(),
  created_by: z.string().min(1),
  operator_tier: z.nativeEnum(OperatorTier),
  access_scope: z.string(),
  immutability_flag: z.nativeEnum(ImmutabilityFlag),
  provenance_block: ProvenanceBlockSchema,
  timestamp: z.string().datetime(),
  content_hash: z.string().min(64).max(64),
});

// === Request Record Validator ===
export const RequestRecordSchema = z.object({
  request_id: z.string().min(1),
  operator_id: z.string().min(1),
  operator_tier: z.nativeEnum(OperatorTier),
  permissions_snapshot: z.record(z.boolean()),
  requested_action: z.string().min(1),
  execution_route: z.array(z.string()),
  evidence_bundle_ids: z.array(z.string()),
  generated_artifact_ids: z.array(z.string()),
  status: z.nativeEnum(RequestStatus),
  timestamp: z.string().datetime(),
});

/**
 * Validate any data against a Zod schema.
 * Returns { valid: true, data } on success.
 * Returns { valid: false, errors } on failure.
 */
export function validate<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { valid: true; data: T } | { valid: false; errors: string[] } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { valid: true, data: result.data };
  }
  return {
    valid: false,
    errors: result.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
  };
}
