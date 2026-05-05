/**
 * Aureliius Kernel — Hashing Utilities
 *
 * Provides SHA-256 content hashing for artifact integrity verification.
 * Content hashes are used to detect tampering and ensure provenance integrity.
 *
 * Invariant I-2: Provenance is immutable. Hashes enforce this.
 */

import { createHash } from "crypto";

/**
 * Generate a SHA-256 hash of the provided content.
 * Returns a hex-encoded string.
 */
export function hashContent(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

/**
 * Verify that content matches a known hash.
 * Returns true if the hash matches, false otherwise.
 */
export function verifyHash(content: string | Buffer, expectedHash: string): boolean {
  const actualHash = hashContent(content);
  return actualHash === expectedHash;
}
