/**
 * Aureliius Kernel — Time & ID Utilities
 *
 * Provides deterministic timestamp generation and unique ID creation.
 * All timestamps are ISO 8601 format.
 * All IDs are cryptographically unique.
 */

import { randomBytes } from "crypto";

/**
 * Generate an ISO 8601 timestamp for the current moment.
 */
export function now(): string {
  return new Date().toISOString();
}

/**
 * Generate a unique, cryptographically secure identifier.
 * Format: "arl_" prefix + 24 hex characters.
 */
export function generateId(): string {
  return `arl_${randomBytes(12).toString("hex")}`;
}
