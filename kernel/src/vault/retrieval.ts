/**
 * Aureliius Kernel — Vault Retrieval
 *
 * Handles constrained retrieval of vault assets for execution routes.
 * Retrieval is always scoped by zone, tier, and request context.
 *
 * Invariant I-9: Evidence must be bounded.
 * Invariant I-16: Retrieval is scoped.
 *
 * Route: retrieve_evidence_bundle
 */

import { VaultZone, OperatorTier } from "../types.js";
import { VaultIndexer } from "./indexer.js";

interface RetrievalRequest {
  artifact_ids?: string[];
  zone?: VaultZone;
  artifact_type?: string;
  operator_tier: OperatorTier;
  max_results?: number;
}

interface RetrievalResult {
  artifacts: RetrievedArtifact[];
  total_matched: number;
  bounded: boolean;
  scope_applied: string;
}

interface RetrievedArtifact {
  artifact_id: string;
  artifact_type: string;
  zone: VaultZone;
  path: string;
  content_hash: string;
}

export class VaultRetrieval {
  private indexer: VaultIndexer;
  private maxRetrievalLimit: number = 50;

  constructor(indexer?: VaultIndexer) {
    this.indexer = indexer || new VaultIndexer();
  }

  /**
   * Retrieve artifacts from the vault based on a constrained request.
   *
   * Invariant I-9: Evidence must be bounded.
   * - Retrieval is always limited to max_results.
   * - Unbounded retrieval is never permitted.
   *
   * Invariant I-16: Retrieval is scoped.
   * - Results are filtered by operator tier access.
   * - Canon zone is read-only for all tiers.
   * - Governance zone requires Architect tier.
   */
  retrieve(request: RetrievalRequest): RetrievalResult {
    let candidates: RetrievedArtifact[] = [];

    // If specific artifact IDs are requested, retrieve those.
    if (request.artifact_ids && request.artifact_ids.length > 0) {
      for (const id of request.artifact_ids) {
        const entry = this.indexer.getEntry(id);
        if (entry && this.hasAccess(entry.zone, request.operator_tier)) {
          candidates.push({
            artifact_id: entry.artifact_id,
            artifact_type: entry.artifact_type,
            zone: entry.zone,
            path: entry.path,
            content_hash: entry.content_hash,
          });
        }
      }
    }
    // Otherwise, query by zone or type.
    else {
      let entries = this.indexer.exportIndex();

      // Filter by zone if specified.
      if (request.zone) {
        entries = entries.filter((e) => e.zone === request.zone);
      }

      // Filter by artifact type if specified.
      if (request.artifact_type) {
        entries = entries.filter((e) => e.artifact_type === request.artifact_type);
      }

      // Filter by access tier.
      entries = entries.filter((e) =>
        this.hasAccess(e.zone as VaultZone, request.operator_tier)
      );

      candidates = entries.map((e) => ({
        artifact_id: e.artifact_id,
        artifact_type: e.artifact_type,
        zone: e.zone as VaultZone,
        path: e.path,
        content_hash: e.content_hash,
      }));
    }

    // Invariant I-9: Enforce retrieval bounds.
    const limit = Math.min(
      request.max_results || this.maxRetrievalLimit,
      this.maxRetrievalLimit
    );
    const bounded = candidates.length > limit;
    const results = candidates.slice(0, limit);

    return {
      artifacts: results,
      total_matched: candidates.length,
      bounded,
      scope_applied: this.describeScope(request),
    };
  }

  /**
   * Check if an operator tier has access to a given vault zone.
   */
  private hasAccess(zone: VaultZone, tier: OperatorTier): boolean {
    switch (zone) {
      case VaultZone.CANON:
        // Canon is readable by all tiers (read-only).
        return true;
      case VaultZone.GOVERNANCE:
        // Governance requires Architect or above.
        return tier >= OperatorTier.ARCHITECT;
      case VaultZone.EXECUTION:
        // Execution requires Operator or above.
        return tier >= OperatorTier.OPERATOR;
      case VaultZone.REFERENCE:
        // Reference is readable by all tiers.
        return true;
      case VaultZone.EXTERNAL:
        // External requires Operator or above.
        return tier >= OperatorTier.OPERATOR;
      default:
        return false;
    }
  }

  /**
   * Describe the scope applied to a retrieval for audit purposes.
   */
  private describeScope(request: RetrievalRequest): string {
    const parts: string[] = [];
    if (request.zone) parts.push(`zone=${request.zone}`);
    if (request.artifact_type) parts.push(`type=${request.artifact_type}`);
    parts.push(`tier=${request.operator_tier}`);
    parts.push(`limit=${request.max_results || this.maxRetrievalLimit}`);
    return parts.join(", ");
  }
}
