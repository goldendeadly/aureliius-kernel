/**
 * Aureliius Kernel — Provenance Engine
 *
 * Generates immutable provenance records for every governed artifact.
 * Provenance is the "digital fingerprint" that ensures every decision
 * can be traced back to its origin, transformations, and policy checks.
 *
 * Invariant I-1: No decision without provenance.
 * Invariant I-2: Provenance is immutable.
 * Invariant I-3: Provenance must be referentially complete.
 */

import { ProvenanceBlock } from "../types.js";
import { now } from "../utils/time.js";

export class ProvenanceEngine {
  /**
   * Generate a provenance block for an operation.
   *
   * Every write operation in the kernel MUST have a provenance block.
   * This function is called in the postflight phase of every request.
   *
   * @param origin - Who or what initiated this operation (operator ID or system module).
   * @param transformationSteps - The ordered list of modules that processed this request.
   * @param policyChecksPassed - The list of policy checks that were satisfied.
   * @param derivationChain - Optional list of source artifact IDs this was derived from.
   */
  generate(
    origin: string,
    transformationSteps: string[],
    policyChecksPassed: string[],
    derivationChain: string[] = []
  ): ProvenanceBlock {
    // Invariant I-3: Provenance must be referentially complete.
    // Origin must always be specified.
    if (!origin || origin.trim().length === 0) {
      throw new Error(
        "PROVENANCE VIOLATION [I-3]: Origin must be specified. " +
        "A provenance block cannot exist without a referentially complete origin."
      );
    }

    // Invariant I-1: No decision without provenance.
    // Transformation steps must be non-empty (something must have happened).
    if (transformationSteps.length === 0) {
      throw new Error(
        "PROVENANCE VIOLATION [I-1]: Transformation steps must be non-empty. " +
        "A provenance block requires at least one transformation step."
      );
    }

    const block: ProvenanceBlock = {
      origin,
      derivation_chain: derivationChain,
      transformation_steps: transformationSteps,
      policy_checks_passed: policyChecksPassed,
      timestamp: now(),
    };

    return block;
  }

  /**
   * Validate that a provenance block is structurally complete.
   * Returns true if valid, throws if invalid.
   *
   * Invariant I-2: Provenance is immutable.
   * Invariant I-3: Provenance must be referentially complete.
   */
  validate(block: ProvenanceBlock): boolean {
    if (!block.origin) {
      throw new Error("PROVENANCE VIOLATION [I-3]: Missing origin field.");
    }
    if (!block.timestamp) {
      throw new Error("PROVENANCE VIOLATION [I-3]: Missing timestamp field.");
    }
    if (!Array.isArray(block.transformation_steps) || block.transformation_steps.length === 0) {
      throw new Error("PROVENANCE VIOLATION [I-1]: Transformation steps are empty.");
    }
    if (!Array.isArray(block.policy_checks_passed)) {
      throw new Error("PROVENANCE VIOLATION [I-3]: Policy checks field is not an array.");
    }
    return true;
  }

  /**
   * Append a transformation step to an existing provenance chain.
   * This creates a NEW provenance block (immutability preserved).
   *
   * Invariant I-2: The original block is never modified.
   */
  extend(
    existingBlock: ProvenanceBlock,
    newStep: string,
    additionalPolicyCheck?: string
  ): ProvenanceBlock {
    return {
      origin: existingBlock.origin,
      derivation_chain: [...existingBlock.derivation_chain],
      transformation_steps: [...existingBlock.transformation_steps, newStep],
      policy_checks_passed: additionalPolicyCheck
        ? [...existingBlock.policy_checks_passed, additionalPolicyCheck]
        : [...existingBlock.policy_checks_passed],
      timestamp: now(),
    };
  }
}
