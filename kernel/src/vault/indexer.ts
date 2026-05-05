/**
 * Aureliius Kernel — Vault Indexer
 *
 * Maintains the compiled index of all vault assets.
 * The index is the "table of contents" for the vault.
 * It maps artifact IDs to their locations, zones, and metadata.
 *
 * Route: rebuild_vault_index
 */

import { ArtifactRecord, VaultZone } from "../types.js";
import { hashContent } from "../utils/hashing.js";
import { now } from "../utils/time.js";

interface VaultIndexEntry {
  artifact_id: string;
  artifact_type: string;
  zone: VaultZone;
  path: string;
  content_hash: string;
  immutability_flag: string;
  indexed_at: string;
}

export class VaultIndexer {
  private index: Map<string, VaultIndexEntry> = new Map();
  private lastRebuild: string | null = null;

  /**
   * Rebuild the vault index from manifests.
   * Scans all vault zones and creates a unified index.
   *
   * In production, this reads from the filesystem or object storage.
   * In this alpha, it operates on the in-memory index.
   */
  async rebuildIndex(): Promise<{ entries: number; timestamp: string }> {
    // In production: scan vault directories, read manifests, compile index.
    // For alpha: initialize with empty index ready for entries.
    this.lastRebuild = now();

    return {
      entries: this.index.size,
      timestamp: this.lastRebuild,
    };
  }

  /**
   * Add an artifact to the index.
   */
  addEntry(
    artifactId: string,
    artifactType: string,
    zone: VaultZone,
    path: string,
    contentHash: string,
    immutabilityFlag: string
  ): VaultIndexEntry {
    const entry: VaultIndexEntry = {
      artifact_id: artifactId,
      artifact_type: artifactType,
      zone,
      path,
      content_hash: contentHash,
      immutability_flag: immutabilityFlag,
      indexed_at: now(),
    };

    this.index.set(artifactId, entry);
    return entry;
  }

  /**
   * Look up an artifact by ID.
   */
  getEntry(artifactId: string): VaultIndexEntry | undefined {
    return this.index.get(artifactId);
  }

  /**
   * Query the index by zone.
   */
  getByZone(zone: VaultZone): VaultIndexEntry[] {
    return Array.from(this.index.values()).filter((entry) => entry.zone === zone);
  }

  /**
   * Query the index by artifact type.
   */
  getByType(artifactType: string): VaultIndexEntry[] {
    return Array.from(this.index.values()).filter(
      (entry) => entry.artifact_type === artifactType
    );
  }

  /**
   * Verify the integrity of an indexed artifact by comparing its stored hash.
   */
  verifyIntegrity(artifactId: string, currentContent: string): boolean {
    const entry = this.index.get(artifactId);
    if (!entry) return false;
    return hashContent(currentContent) === entry.content_hash;
  }

  /**
   * Remove an entry from the index (for quarantine operations only).
   */
  removeEntry(artifactId: string): boolean {
    return this.index.delete(artifactId);
  }

  /**
   * Get the total number of indexed artifacts.
   */
  getSize(): number {
    return this.index.size;
  }

  /**
   * Export the full index as a serializable object.
   */
  exportIndex(): VaultIndexEntry[] {
    return Array.from(this.index.values());
  }
}
