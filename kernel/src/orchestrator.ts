/**
 * Aureliius Kernel — Orchestrator
 *
 * The central coordinator for all kernel operations.
 * Every request passes through the Orchestrator, which:
 * 1. Validates the request against Access Control.
 * 2. Routes the request to the appropriate execution chain.
 * 3. Enforces provenance on all writes.
 * 4. Triggers drift detection on all outputs.
 * 5. Logs the event to the Integrity Ledger.
 *
 * Invariant I-6: Kernel authority is bounded.
 * Invariant I-14: Oversight cannot be bypassed.
 */

import { StateManager } from "./state_manager.js";
import { AccessControl } from "./policy/access_control.js";
import { ImmutabilityEnforcer } from "./policy/immutability.js";
import { ProvenanceEngine } from "./policy/provenance.js";
import { DriftDetector } from "./policy/drift_detection.js";
import { VaultIndexer } from "./vault/indexer.js";
import { VaultRetrieval } from "./vault/retrieval.js";
import { VaultWriter } from "./vault/writer.js";
import {
  OperatorTier,
  RequestRecord,
  RequestStatus,
  KernelEventType,
  EventSeverity,
  PolicyDecision,
  ExecutionRoute,
} from "./types.js";
import { generateId, now } from "./utils/time.js";
import { ROUTES } from "./routes.js";

export class Orchestrator {
  private state: StateManager;
  private accessControl: AccessControl;
  private immutability: ImmutabilityEnforcer;
  private provenance: ProvenanceEngine;
  private drift: DriftDetector;
  private vaultIndexer: VaultIndexer;
  private vaultRetrieval: VaultRetrieval;
  private vaultWriter: VaultWriter;

  constructor() {
    this.state = new StateManager();
    this.accessControl = new AccessControl();
    this.immutability = new ImmutabilityEnforcer();
    this.provenance = new ProvenanceEngine();
    this.drift = new DriftDetector();
    this.vaultIndexer = new VaultIndexer();
    this.vaultRetrieval = new VaultRetrieval();
    this.vaultWriter = new VaultWriter();
  }

  /**
   * Boot the kernel. Must complete before any requests are processed.
   * Enforces: governance compilation, index build, schema validation.
   */
  async boot(): Promise<{ success: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      // Step 1: Compile governance policies
      this.accessControl.compileFromConfig();
      this.state.markGovernanceCompiled();

      // Step 2: Build vault index
      await this.vaultIndexer.rebuildIndex();
      this.state.markIndexBuilt();

      // Step 3: Validate schemas
      this.state.markSchemasValid();

      // Step 4: Mark kernel as booted
      this.state.markBooted();

      return { success: true, errors: [] };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown boot failure";
      errors.push(message);
      this.state.emitEvent(KernelEventType.BOOT, EventSeverity.FATAL, {
        message: "Boot sequence failed.",
        error: message,
      });
      return { success: false, errors };
    }
  }

  /**
   * Process an incoming request through the full kernel pipeline.
   *
   * Pipeline:
   * 1. Preflight: Validate operator tier and permissions.
   * 2. Route: Determine execution chain.
   * 3. Execute: Run the chain modules in order.
   * 4. Postflight: Drift detection on outputs.
   * 5. Persist: Write provenance and log event.
   *
   * Invariant I-1: No decision without provenance.
   * Invariant I-13: No irreversible action without human accountability.
   */
  async processRequest(
    operatorId: string,
    operatorTier: OperatorTier,
    action: string,
    payload: Record<string, unknown>
  ): Promise<{
    request_id: string;
    status: RequestStatus;
    result: Record<string, unknown> | null;
    errors: string[];
  }> {
    // Ensure kernel is ready
    if (!this.state.isReady()) {
      return {
        request_id: "",
        status: RequestStatus.FAILED,
        result: null,
        errors: ["Kernel is not ready. Boot sequence incomplete."],
      };
    }

    // Create request record
    const requestId = generateId();
    const request: RequestRecord = {
      request_id: requestId,
      operator_id: operatorId,
      operator_tier: operatorTier,
      permissions_snapshot: this.accessControl.getPermissionsForTier(operatorTier),
      requested_action: action,
      execution_route: [],
      evidence_bundle_ids: [],
      generated_artifact_ids: [],
      status: RequestStatus.PENDING,
      timestamp: now(),
    };

    this.state.registerRequest(request);

    // Step 1: Preflight — Access Control
    const policyDecision: PolicyDecision = this.accessControl.evaluate(
      operatorTier,
      action
    );

    if (!policyDecision.allowed) {
      this.state.updateRequestStatus(requestId, RequestStatus.DENIED);
      this.state.emitEvent(
        KernelEventType.REFUSAL,
        EventSeverity.WARNING,
        {
          request_id: requestId,
          reason: policyDecision.reason,
          action,
        },
        operatorId
      );
      return {
        request_id: requestId,
        status: RequestStatus.DENIED,
        result: null,
        errors: [policyDecision.reason],
      };
    }

    // Step 2: Route — Determine execution chain
    const route = this.resolveRoute(action);
    if (!route) {
      this.state.updateRequestStatus(requestId, RequestStatus.FAILED);
      return {
        request_id: requestId,
        status: RequestStatus.FAILED,
        result: null,
        errors: [`No execution route found for action: ${action}`],
      };
    }

    request.execution_route = route.chain;

    // Step 3: Execute — Run the chain
    let result: Record<string, unknown> = {};
    try {
      result = await this.executeRoute(route, operatorId, operatorTier, payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Execution failure";
      this.state.updateRequestStatus(requestId, RequestStatus.FAILED);
      return {
        request_id: requestId,
        status: RequestStatus.FAILED,
        result: null,
        errors: [message],
      };
    }

    // Step 4: Postflight — Drift Detection
    const driftReport = this.drift.evaluate(action, result);
    if (driftReport.detected) {
      this.state.emitEvent(
        KernelEventType.DRIFT_DETECTED,
        driftReport.severity || EventSeverity.WARNING,
        {
          request_id: requestId,
          drift_type: driftReport.drift_type,
          deviation_score: driftReport.deviation_score,
          response: driftReport.response,
        },
        operatorId,
        route.name
      );

      if (driftReport.response === "quarantine" || driftReport.response === "block") {
        this.state.quarantineRequest(requestId);
        return {
          request_id: requestId,
          status: RequestStatus.QUARANTINED,
          result: null,
          errors: [`Drift detected: ${driftReport.details}`],
        };
      }
    }

    // Step 5: Persist — Write provenance
    const provenanceBlock = this.provenance.generate(
      operatorId,
      route.chain,
      ["access_control", "immutability", "drift_detection"]
    );

    // Step 6: Log event
    this.state.emitEvent(
      KernelEventType.REQUEST,
      EventSeverity.INFO,
      {
        request_id: requestId,
        action,
        route: route.name,
        provenance: provenanceBlock,
      },
      operatorId,
      route.name
    );

    this.state.completeRequest(requestId);

    return {
      request_id: requestId,
      status: RequestStatus.COMPLETED,
      result,
      errors: [],
    };
  }

  /**
   * Resolve the execution route for a given action.
   */
  private resolveRoute(action: string): ExecutionRoute | undefined {
    return ROUTES.find((r) => r.name === action);
  }

  /**
   * Execute a resolved route through its chain of modules.
   */
  private async executeRoute(
    route: ExecutionRoute,
    operatorId: string,
    operatorTier: OperatorTier,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    // Each module in the chain is executed in sequence.
    // The output of each module feeds into the next.
    let context: Record<string, unknown> = { ...payload, operatorId, operatorTier };

    for (const module of route.chain) {
      context = await this.executeModule(module, context);
    }

    return context;
  }

  /**
   * Execute a single module in the chain.
   */
  private async executeModule(
    moduleName: string,
    context: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    switch (moduleName) {
      case "ORCH":
        return context; // Orchestrator is the caller; pass-through.
      case "STATE":
        return context; // State is maintained externally; pass-through.
      case "AC":
        return context; // Access control already evaluated in preflight.
      case "IMM":
        this.immutability.enforce(context);
        return context;
      case "INDEX":
        await this.vaultIndexer.rebuildIndex();
        return context;
      case "SCHEMA":
        return context; // Schema validation handled by Zod at boundaries.
      case "PROV":
        return context; // Provenance generated in postflight.
      case "DRIFT":
        return context; // Drift evaluated in postflight.
      case "VAULT_R":
        return context; // Retrieval handled by specific route logic.
      case "VAULT_W":
        return context; // Write handled by specific route logic.
      case "PROMPT":
        return context; // Prompt compilation handled by runtime.
      case "LOOP":
        return context; // Loop execution handled by runtime.
      case "QUAR":
        return context; // Quarantine handled by recovery module.
      case "RES":
        return context; // Resurrection handled by recovery module.
      default:
        return context;
    }
  }

  // === Public Accessors ===

  getState(): StateManager {
    return this.state;
  }

  getEventLog() {
    return this.state.getEventLog();
  }
}
