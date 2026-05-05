/**
 * Aureliius Kernel — Vault Writer
 *
 * Handles all write operations to the vault.
 * Every write MUST have provenance and MUST pass immutability checks.
 *
 * Invariant I-1: No decision without provenance.
 * Invariant I-2: Provenance is immutable.
 * Invariant I-5: Canon supremacy (no writes to canon).
 *
 * Route: persist_artifact
 */

import {
  ArtifactRecord,
  VaultZone,
  ImmutabilityFlag,
  OperatorTier,
  ProvenanceBlock,
} from "../types.js";
import { VaultIndexer } from "./indexer.js";
import { ImmutabilityEnforcer } from "../policy/immutability.js";
import { hashContent } from "../utils/hashing.js";
import { generateId, now } from "../utils/time.js";

interface WriteRequest {
  content: string;
  artifact_type: string;
  target_zone: VaultZone;
  operator_id: string;
  operator_tier: OperatorTier;
  provenance: ProvenanceBlock;
  source_artifact_ids?: string[];
}

interface WriteResult {
  success: boolean;
  artifact_id: string;
  content_hash: string;
  zone: VaultZone;
  path: string;
  error?: string;
}

export class VaultWriter {
  private indexer: VaultIndexer;
  private immutability: ImmutabilityEnforcer;
  private ledger: LedgerEntry[] = [];

  constructor(indexer?: VaultIndexer, immutability?: ImmutabilityEnforcer) {
    this.indexer = indexer || new VaultIndexer();
    this.immutability = immutability || new ImmutabilityEnforcer();
  }

  /**
   * Write an artifact to the vault.
   *
   * Enforces:
   * - Immutability rules (no writes to Canon, no modification of sealed).
   * - Provenance requirement (every write must have a provenance block).
   * - Content hashing (for integrity verification).
   * - Ledger entry (append-only audit trail).
   */
  write(request: WriteRequest): WriteResult {
    const artifactId = generateId();

    // Enforce immutability rules.
    try {
      this.immutability.enforce({
        target_zone: request.target_zone,
        artifact_id: artifactId,
        operatorTier: request.operator_tier,
        operation: "write",
      });
    } catch (error) {
      return {
        success: false,
        artifact_id: artifactId,
        content_hash: "",
        zone: request.target_zone,
        path: "",
        error: error instanceof Error ? error.message : "Immutability check failed.",
      };
    }

    // Invariant I-1: Provenance is required.
    if (!request.provenance || !request.provenance.origin) {
      return {
        success: false,
        artifact_id: artifactId,
        content_hash: "",
        zone: request.target_zone,
        path: "",
        error: "WRITE DENIED [I-1]: No provenance block provided.",
      };
    }

    // Generate content hash.
    const contentHash = hashContent(request.content);

    // Determine storage path.
    const path = this.generatePath(request.target_zone, request.artifact_type, artifactId);

    // Determine immutability flag based on zone.
    const immutabilityFlag = this.immutability.getZoneImmutability(request.target_zone);

    // Add to vault index.
    this.indexer.addEntry(
      artifactId,
      request.artifact_type,
      request.target_zone,
      path,
      contentHash,
      immutabilityFlag
    );

    // Write to append-only ledger.
    this.appendToLedger({
      artifact_id: artifactId,
      operation: "write",
      zone: request.target_zone,
      operator_id: request.operator_id,
      operator_tier: request.operator_tier,
      content_hash: contentHash,
      provenance: request.provenance,
      timestamp: now(),
    });

    return {
      success: true,
      artifact_id: artifactId,
      content_hash: contentHash,
      zone: request.target_zone,
      path,
    };
  }

  /**
   * Append an entry to the integrity ledger.
   * The ledger is append-only. No updates. No deletes.
   */
  private appendToLedger(entry: LedgerEntry): void {
    this.ledger.push(entry);
  }

  /**
   * Generate the storage path for an artifact.
   */
  private generatePath(zone: VaultZone, type: string, id: string): string {
    return `/vault/${zone}/${type}/${id}.json`;
  }

  /**
   * Get the full integrity ledger (read-only export).
   */
  getLedger(): ReadonlyArray<LedgerEntry> {
    return [...this.ledger];
  }
}

// === Ledger Entry Type ===
interface LedgerEntry {
  artifact_id: string;
  operation: string;
  zone: VaultZone;
  operator_id: string;
  operator_tier: OperatorTier;
  content_hash: string;
  provenance: ProvenanceBlock;
  timestamp: string;
}
