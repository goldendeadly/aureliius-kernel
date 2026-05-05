/**
 * Aureliius Kernel — V1 Execution Routes
 *
 * The 10 minimal routes required for a complete kernel lifecycle.
 * All routes implicitly begin with ORCH + STATE.
 *
 * These routes define the "nervous system" of the kernel.
 * Each route is a strict, ordered chain of modules.
 */

import { ExecutionRoute } from "./types.js";

export const ROUTES: ExecutionRoute[] = [
  {
    name: "boot_kernel",
    intent: "Start kernel, compile governance, build indexes, confirm readiness.",
    chain: ["ORCH", "STATE", "AC", "IMM", "INDEX", "SCHEMA", "DRIFT"],
    writes: [],
  },
  {
    name: "rebuild_vault_index",
    intent: "Rebuild compiled vault index from manifests and hashes.",
    chain: ["ORCH", "STATE", "AC", "IMM", "INDEX", "SCHEMA", "PROV", "VAULT_W", "DRIFT"],
    writes: ["/kernel/config/vault_index.json"],
  },
  {
    name: "retrieve_evidence_bundle",
    intent: "Pull a constrained set of vault assets for a request.",
    chain: ["ORCH", "STATE", "AC", "IMM", "VAULT_R", "SCHEMA", "DRIFT"],
    writes: [],
  },
  {
    name: "compile_prompt_payload",
    intent: "Compile structured intent and evidence into an executable prompt payload.",
    chain: ["ORCH", "STATE", "AC", "IMM", "VAULT_R", "PROMPT", "SCHEMA", "PROV", "DRIFT", "VAULT_W"],
    writes: ["/vault/execution/"],
  },
  {
    name: "run_recursive_loop",
    intent: "Execute a structured loop (strategy/synthesis/planning) using evidence.",
    chain: ["ORCH", "STATE", "AC", "IMM", "VAULT_R", "LOOP", "SCHEMA", "PROV", "DRIFT", "VAULT_W"],
    writes: ["/vault/execution/"],
  },
  {
    name: "generate_spec_artifact",
    intent: "Produce a formal spec artifact (md/json) using evidence and optional loop.",
    chain: ["ORCH", "STATE", "AC", "IMM", "VAULT_R", "PROMPT", "SCHEMA", "PROV", "DRIFT", "VAULT_W"],
    writes: ["/vault/execution/"],
  },
  {
    name: "persist_artifact",
    intent: "Persist an externally produced artifact into the vault with provenance.",
    chain: ["ORCH", "STATE", "AC", "IMM", "SCHEMA", "PROV", "VAULT_W", "DRIFT"],
    writes: ["depends on target zone; canon denied by IMM"],
  },
  {
    name: "validate_artifact_coherence",
    intent: "Validate a given artifact against schema and governance rules.",
    chain: ["ORCH", "STATE", "AC", "IMM", "SCHEMA", "DRIFT"],
    writes: [],
  },
  {
    name: "quarantine_artifact",
    intent: "Move an artifact into quarantine with forensic context.",
    chain: ["ORCH", "STATE", "AC", "IMM", "QUAR", "PROV", "VAULT_W", "DRIFT"],
    writes: ["quarantine entry + event record"],
  },
  {
    name: "trigger_resurrection",
    intent: "Execute recovery routine after governance failure or drift event.",
    chain: ["ORCH", "STATE", "AC", "IMM", "RES", "INDEX", "SCHEMA", "PROV", "DRIFT", "VAULT_W"],
    writes: ["recovery report + rebuilt indexes + restored state artifacts"],
  },
];
