/**
 * Aureliius Kernel — Loop Engine
 *
 * Executes structured recursive loops (strategy, synthesis, planning).
 * The Loop Engine is the "thinking" module of the kernel.
 * It takes evidence, applies structured reasoning, and produces artifacts.
 *
 * Invariant I-8: Indeterminate is a first-class outcome.
 * Invariant I-9: Evidence must be bounded.
 * Invariant I-10: Drift overrides confidence.
 *
 * Route: run_recursive_loop
 */

import { OperatorTier, EventSeverity } from "../types.js";
import { generateId, now } from "../utils/time.js";

// === Loop Configuration ===
export enum LoopType {
  STRATEGY = "strategy",
  SYNTHESIS = "synthesis",
  PLANNING = "planning",
  VALIDATION = "validation",
  DIAGNOSTIC = "diagnostic",
}

interface LoopConfig {
  type: LoopType;
  max_iterations: number;
  convergence_threshold: number;
  allow_indeterminate: boolean;
  require_evidence: boolean;
}

interface LoopInput {
  intent: string;
  evidence_ids: string[];
  constraints: string[];
  operator_id: string;
  operator_tier: OperatorTier;
}

interface LoopIteration {
  iteration_id: string;
  iteration_number: number;
  input_hash: string;
  output_hash: string;
  convergence_score: number;
  timestamp: string;
}

export enum LoopOutcome {
  CONVERGED = "converged",
  INDETERMINATE = "indeterminate",
  DIVERGED = "diverged",
  MAX_ITERATIONS = "max_iterations_reached",
}

interface LoopResult {
  loop_id: string;
  type: LoopType;
  outcome: LoopOutcome;
  iterations: LoopIteration[];
  final_output: Record<string, unknown>;
  convergence_score: number;
  timestamp: string;
}

export class LoopEngine {
  private defaultConfig: LoopConfig = {
    type: LoopType.SYNTHESIS,
    max_iterations: 5,
    convergence_threshold: 0.85,
    allow_indeterminate: true,
    require_evidence: true,
  };

  /**
   * Execute a structured recursive loop.
   *
   * The loop iterates until:
   * 1. Convergence threshold is met (output stabilizes).
   * 2. Max iterations is reached.
   * 3. Divergence is detected (output is getting worse).
   *
   * Invariant I-8: If the loop cannot converge, "indeterminate"
   * is returned as a valid, first-class outcome.
   */
  async execute(
    input: LoopInput,
    config?: Partial<LoopConfig>
  ): Promise<LoopResult> {
    const loopConfig = { ...this.defaultConfig, ...config };
    const loopId = generateId();
    const iterations: LoopIteration[] = [];
    let currentOutput: Record<string, unknown> = {};
    let previousConvergence = 0;

    // Invariant I-9: Evidence must be bounded.
    if (loopConfig.require_evidence && input.evidence_ids.length === 0) {
      return {
        loop_id: loopId,
        type: loopConfig.type,
        outcome: LoopOutcome.INDETERMINATE,
        iterations: [],
        final_output: { error: "No evidence provided. Loop cannot execute." },
        convergence_score: 0,
        timestamp: now(),
      };
    }

    for (let i = 0; i < loopConfig.max_iterations; i++) {
      const iterationId = generateId();

      // Execute one iteration of the loop.
      // In production, this calls the LLM or reasoning engine.
      // In alpha, we simulate convergence.
      const iterationOutput = await this.executeIteration(
        input,
        currentOutput,
        i,
        loopConfig
      );

      const convergenceScore = this.calculateConvergence(
        currentOutput,
        iterationOutput
      );

      iterations.push({
        iteration_id: iterationId,
        iteration_number: i + 1,
        input_hash: `iter_${i}_input`,
        output_hash: `iter_${i}_output`,
        convergence_score: convergenceScore,
        timestamp: now(),
      });

      currentOutput = iterationOutput;

      // Check for convergence.
      if (convergenceScore >= loopConfig.convergence_threshold) {
        return {
          loop_id: loopId,
          type: loopConfig.type,
          outcome: LoopOutcome.CONVERGED,
          iterations,
          final_output: currentOutput,
          convergence_score: convergenceScore,
          timestamp: now(),
        };
      }

      // Check for divergence (getting worse).
      if (convergenceScore < previousConvergence - 0.1) {
        return {
          loop_id: loopId,
          type: loopConfig.type,
          outcome: LoopOutcome.DIVERGED,
          iterations,
          final_output: currentOutput,
          convergence_score: convergenceScore,
          timestamp: now(),
        };
      }

      previousConvergence = convergenceScore;
    }

    // Invariant I-8: Indeterminate is a first-class outcome.
    const finalOutcome = loopConfig.allow_indeterminate
      ? LoopOutcome.INDETERMINATE
      : LoopOutcome.MAX_ITERATIONS;

    return {
      loop_id: loopId,
      type: loopConfig.type,
      outcome: finalOutcome,
      iterations,
      final_output: currentOutput,
      convergence_score: previousConvergence,
      timestamp: now(),
    };
  }

  /**
   * Execute a single iteration of the loop.
   * In production, this integrates with the LLM via the Prompt Compiler.
   */
  private async executeIteration(
    input: LoopInput,
    previousOutput: Record<string, unknown>,
    iterationNumber: number,
    _config: LoopConfig
  ): Promise<Record<string, unknown>> {
    // Alpha implementation: simulate structured reasoning.
    return {
      intent: input.intent,
      iteration: iterationNumber + 1,
      evidence_count: input.evidence_ids.length,
      constraints_applied: input.constraints,
      previous_output_keys: Object.keys(previousOutput),
      processed_at: now(),
    };
  }

  /**
   * Calculate convergence between two outputs.
   * Returns a score between 0 (completely different) and 1 (identical).
   */
  private calculateConvergence(
    previous: Record<string, unknown>,
    current: Record<string, unknown>
  ): number {
    const prevKeys = Object.keys(previous);
    const currKeys = Object.keys(current);

    if (prevKeys.length === 0) return 0;

    // Simple key-overlap convergence for alpha.
    const overlap = prevKeys.filter((k) => currKeys.includes(k)).length;
    return overlap / Math.max(prevKeys.length, currKeys.length);
  }
}
