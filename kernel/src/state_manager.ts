/**
 * Aureliius Kernel — State Manager
 *
 * Maintains the controlled runtime state of the kernel.
 * The state manager is the single source of truth for kernel readiness,
 * active requests, and event history.
 *
 * Invariant: State transitions are explicit and auditable.
 */

import {
  KernelState,
  KernelEvent,
  KernelEventType,
  EventSeverity,
  RequestRecord,
  RequestStatus,
} from "./types.js";
import { generateId, now } from "./utils/time.js";

export class StateManager {
  private state: KernelState;

  constructor() {
    this.state = {
      booted: false,
      governance_compiled: false,
      index_built: false,
      schemas_valid: false,
      active_requests: new Map(),
      event_log: [],
    };
  }

  // === Boot State ===

  markBooted(): void {
    this.state.booted = true;
    this.emitEvent(KernelEventType.BOOT, EventSeverity.INFO, {
      message: "Kernel boot sequence completed.",
    });
  }

  markGovernanceCompiled(): void {
    this.state.governance_compiled = true;
  }

  markIndexBuilt(): void {
    this.state.index_built = true;
  }

  markSchemasValid(): void {
    this.state.schemas_valid = true;
  }

  isReady(): boolean {
    return (
      this.state.booted &&
      this.state.governance_compiled &&
      this.state.index_built &&
      this.state.schemas_valid
    );
  }

  // === Request Tracking ===

  registerRequest(request: RequestRecord): void {
    this.state.active_requests.set(request.request_id, request);
  }

  updateRequestStatus(requestId: string, status: RequestStatus): void {
    const request = this.state.active_requests.get(requestId);
    if (request) {
      request.status = status;
    }
  }

  getRequest(requestId: string): RequestRecord | undefined {
    return this.state.active_requests.get(requestId);
  }

  completeRequest(requestId: string): void {
    this.updateRequestStatus(requestId, RequestStatus.COMPLETED);
  }

  quarantineRequest(requestId: string): void {
    this.updateRequestStatus(requestId, RequestStatus.QUARANTINED);
  }

  // === Event Logging ===

  emitEvent(
    type: KernelEventType,
    severity: EventSeverity,
    context: Record<string, unknown>,
    operatorId?: string,
    route?: string
  ): KernelEvent {
    const event: KernelEvent = {
      event_id: generateId(),
      event_type: type,
      severity,
      context,
      operator_id: operatorId,
      route,
      timestamp: now(),
    };
    this.state.event_log.push(event);
    return event;
  }

  getEventLog(): KernelEvent[] {
    return [...this.state.event_log];
  }

  getState(): Readonly<KernelState> {
    return this.state;
  }
}
