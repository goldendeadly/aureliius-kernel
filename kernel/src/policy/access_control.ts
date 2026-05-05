/**
 * Aureliius Kernel — Access Control
 *
 * Enforces operator tier permissions across all kernel operations.
 * The Access Control module is the first gate in every execution route.
 *
 * Invariant I-4: Governance cannot execute.
 * Invariant I-5: Canon supremacy.
 * Invariant I-6: Kernel authority is bounded.
 * Invariant I-14: Oversight cannot be bypassed.
 * Invariant I-15: Overrides must be attributable.
 */

import { OperatorTier, PolicyDecision } from "../types.js";

interface ActionPolicy {
  action: string;
  minimum_tier: OperatorTier;
  requires_human: boolean;
  description: string;
}

export class AccessControl {
  private policies: ActionPolicy[] = [];

  /**
   * Compile access control policies from kernel configuration.
   * This defines which operator tiers can perform which actions.
   */
  compileFromConfig(): void {
    this.policies = [
      // Boot and system operations require Architect or Origin tier
      {
        action: "boot_kernel",
        minimum_tier: OperatorTier.ARCHITECT,
        requires_human: false,
        description: "Initialize the kernel runtime.",
      },
      {
        action: "rebuild_vault_index",
        minimum_tier: OperatorTier.ARCHITECT,
        requires_human: false,
        description: "Rebuild the vault index from manifests.",
      },
      // Retrieval is available to Operators and above
      {
        action: "retrieve_evidence_bundle",
        minimum_tier: OperatorTier.OPERATOR,
        requires_human: false,
        description: "Retrieve evidence from the vault.",
      },
      // Prompt compilation requires Operator tier
      {
        action: "compile_prompt_payload",
        minimum_tier: OperatorTier.OPERATOR,
        requires_human: false,
        description: "Compile a prompt payload for execution.",
      },
      // Recursive loops require Operator tier
      {
        action: "run_recursive_loop",
        minimum_tier: OperatorTier.OPERATOR,
        requires_human: false,
        description: "Execute a recursive synthesis loop.",
      },
      // Artifact generation requires Operator tier
      {
        action: "generate_spec_artifact",
        minimum_tier: OperatorTier.OPERATOR,
        requires_human: false,
        description: "Generate a formal specification artifact.",
      },
      // Persisting artifacts requires Operator tier
      {
        action: "persist_artifact",
        minimum_tier: OperatorTier.OPERATOR,
        requires_human: false,
        description: "Persist an artifact into the vault.",
      },
      // Validation is available to all tiers
      {
        action: "validate_artifact_coherence",
        minimum_tier: OperatorTier.PUBLIC,
        requires_human: false,
        description: "Validate an artifact against schemas.",
      },
      // Quarantine requires Architect tier (irreversible containment)
      {
        action: "quarantine_artifact",
        minimum_tier: OperatorTier.ARCHITECT,
        requires_human: true,
        description: "Quarantine a compromised artifact.",
      },
      // Resurrection requires Origin tier (highest authority)
      {
        action: "trigger_resurrection",
        minimum_tier: OperatorTier.ORIGIN,
        requires_human: true,
        description: "Execute recovery after governance failure.",
      },
    ];
  }

  /**
   * Evaluate whether an operator is authorized to perform an action.
   *
   * Returns a PolicyDecision with the authorization result and reasoning.
   */
  evaluate(operatorTier: OperatorTier, action: string): PolicyDecision {
    const policy = this.policies.find((p) => p.action === action);

    // If no policy exists for this action, deny by default (fail-closed).
    if (!policy) {
      return {
        allowed: false,
        reason: `No access policy defined for action: ${action}. Denied by default.`,
        invariants_checked: ["I-6"],
        tier_required: OperatorTier.ORIGIN,
        tier_provided: operatorTier,
      };
    }

    // Check tier level
    if (operatorTier < policy.minimum_tier) {
      return {
        allowed: false,
        reason: `Insufficient authority. Action "${action}" requires tier ${policy.minimum_tier} (${this.tierName(policy.minimum_tier)}), operator has tier ${operatorTier} (${this.tierName(operatorTier)}).`,
        invariants_checked: ["I-4", "I-6", "I-14"],
        tier_required: policy.minimum_tier,
        tier_provided: operatorTier,
      };
    }

    // Action is authorized
    return {
      allowed: true,
      reason: `Action "${action}" authorized for tier ${operatorTier} (${this.tierName(operatorTier)}).`,
      invariants_checked: ["I-4", "I-5", "I-6", "I-14", "I-15"],
      tier_required: policy.minimum_tier,
      tier_provided: operatorTier,
    };
  }

  /**
   * Get the full permissions snapshot for a given tier.
   */
  getPermissionsForTier(tier: OperatorTier): Record<string, boolean> {
    const permissions: Record<string, boolean> = {};
    for (const policy of this.policies) {
      permissions[policy.action] = tier >= policy.minimum_tier;
    }
    return permissions;
  }

  /**
   * Check if an action requires human accountability.
   * Invariant I-13: No irreversible action without human accountability.
   */
  requiresHuman(action: string): boolean {
    const policy = this.policies.find((p) => p.action === action);
    return policy?.requires_human ?? true; // Default to requiring human if unknown.
  }

  private tierName(tier: OperatorTier): string {
    const names: Record<OperatorTier, string> = {
      [OperatorTier.PUBLIC]: "public",
      [OperatorTier.OPERATOR]: "operator",
      [OperatorTier.ARCHITECT]: "architect",
      [OperatorTier.ORIGIN]: "origin",
    };
    return names[tier];
  }
}
