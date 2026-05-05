# Aureliius Kernel + RiskShield v1.0

**Governance-Grade Decision Integrity for Enterprise AI**

## Overview

The Aureliius Kernel is the foundational operating layer for sovereign enterprise AI systems. RiskShield is the governance overlay that ensures every AI-assisted decision is traceable, bounded, and compliant.

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  API Layer (Hono)                │
├─────────────────────────────────────────────────┤
│              Orchestrator (Router)               │
├──────────┬──────────┬──────────┬────────────────┤
│  Policy  │  Vault   │ Runtime  │   Recovery     │
│  Layer   │  Layer   │  Layer   │   Layer        │
├──────────┼──────────┼──────────┼────────────────┤
│ Access   │ Indexer  │ Loop     │ Quarantine     │
│ Control  │ Retrieve │ Engine   │ Manager        │
│ Immutab. │ Writer   │ Prompt   │ Resurrection   │
│ Proven.  │          │ Compiler │                │
│ Drift    │          │          │                │
└──────────┴──────────┴──────────┴────────────────┘
```

## Core Invariants

The system enforces 21 canonical invariants. Key invariants include:

- **I-1:** No decision without provenance.
- **I-2:** Provenance is immutable.
- **I-5:** Canon supremacy (no writes to Canon zone).
- **I-6:** Kernel authority is bounded (fail-closed).
- **I-10:** Drift overrides confidence.
- **I-13:** No irreversible action without human accountability.

## Vault Zones

| Zone | Access | Mutability |
|------|--------|------------|
| Canon | All (read-only) | Sealed |
| Governance | Architect+ | Governed |
| Execution | Operator+ | Mutable |
| Reference | All (read-only) | Governed |
| External | Operator+ | Mutable |

## Authority Tiers

| Tier | Name | Capabilities |
|------|------|-------------|
| 0 | Public | Read Canon, Validate |
| 1 | Operator | Execute, Retrieve, Write |
| 2 | Architect | Quarantine, Governance writes |
| 3 | Origin | Resurrection, Full authority |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Kernel health check |
| POST | `/api/govern` | Process a governance request |
| POST | `/api/validate` | Validate an artifact |
| GET | `/api/ledger` | Get the audit event log |
| GET | `/api/state` | Get kernel state |

## Quick Start

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Deployment

Deploy to Vercel:

```bash
vercel deploy
```

## License

Proprietary. All rights reserved. Aureliius AI.
