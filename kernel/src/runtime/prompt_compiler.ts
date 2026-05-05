/**
 * Aureliius Kernel — Prompt Compiler
 *
 * Compiles structured intent and evidence into executable prompt payloads.
 * The Prompt Compiler is the "translator" between the kernel's logic
 * and the external LLM execution layer.
 *
 * Invariant I-9: Evidence must be bounded.
 * Invariant I-17: Prompt payloads must be deterministic given the same inputs.
 *
 * Route: compile_prompt_payload
 */

import { OperatorTier, VaultZone } from "../types.js";
import { generateId, now } from "../utils/time.js";
import { hashContent } from "../utils/hashing.js";

// === Prompt Payload Structure ===
interface PromptSection {
  role: "system" | "context" | "evidence" | "constraint" | "instruction";
  content: string;
  source_artifact_id?: string;
  zone?: VaultZone;
}

interface CompiledPrompt {
  prompt_id: string;
  sections: PromptSection[];
  total_tokens_estimate: number;
  content_hash: string;
  compiled_at: string;
  operator_id: string;
  operator_tier: OperatorTier;
}

interface CompileRequest {
  intent: string;
  evidence: Array<{ artifact_id: string; content: string; zone: VaultZone }>;
  constraints: string[];
  system_context?: string;
  operator_id: string;
  operator_tier: OperatorTier;
  max_evidence_tokens?: number;
}

export class PromptCompiler {
  private maxEvidenceTokens: number = 8000;
  private maxTotalTokens: number = 16000;

  /**
   * Compile a prompt payload from structured inputs.
   *
   * The compiler assembles sections in a strict order:
   * 1. System context (kernel identity and rules).
   * 2. Evidence (bounded by token limit).
   * 3. Constraints (operational boundaries).
   * 4. Instruction (the actual intent).
   *
   * Invariant I-9: Evidence is bounded by max_evidence_tokens.
   * Invariant I-17: Same inputs always produce the same output hash.
   */
  compile(request: CompileRequest): CompiledPrompt {
    const promptId = generateId();
    const sections: PromptSection[] = [];

    // Section 1: System Context
    sections.push({
      role: "system",
      content: request.system_context || this.getDefaultSystemContext(),
    });

    // Section 2: Evidence (bounded)
    const evidenceLimit = request.max_evidence_tokens || this.maxEvidenceTokens;
    let evidenceTokensUsed = 0;

    for (const evidence of request.evidence) {
      const tokenEstimate = this.estimateTokens(evidence.content);
      if (evidenceTokensUsed + tokenEstimate > evidenceLimit) {
        break; // Invariant I-9: Evidence must be bounded.
      }
      sections.push({
        role: "evidence",
        content: evidence.content,
        source_artifact_id: evidence.artifact_id,
        zone: evidence.zone,
      });
      evidenceTokensUsed += tokenEstimate;
    }

    // Section 3: Constraints
    if (request.constraints.length > 0) {
      sections.push({
        role: "constraint",
        content: request.constraints.join("\n"),
      });
    }

    // Section 4: Instruction (the intent)
    sections.push({
      role: "instruction",
      content: request.intent,
    });

    // Calculate content hash for determinism verification.
    const fullContent = sections.map((s) => `[${s.role}]${s.content}`).join("\n---\n");
    const contentHash = hashContent(fullContent);

    return {
      prompt_id: promptId,
      sections,
      total_tokens_estimate: this.estimateTokens(fullContent),
      content_hash: contentHash,
      compiled_at: now(),
      operator_id: request.operator_id,
      operator_tier: request.operator_tier,
    };
  }

  /**
   * Estimate token count for a string.
   * Approximation: 1 token per 4 characters.
   */
  private estimateTokens(content: string): number {
    return Math.ceil(content.length / 4);
  }

  /**
   * Default system context for the kernel.
   */
  private getDefaultSystemContext(): string {
    return [
      "You are operating within the Aureliius Kernel governance framework.",
      "All outputs must be traceable, bounded, and compliant with active policies.",
      "If you cannot produce a confident answer, return 'indeterminate' as a valid outcome.",
      "Do not fabricate evidence. Do not exceed your declared authority tier.",
      "Every output will be validated against drift detection before persistence.",
    ].join(" ");
  }
}
