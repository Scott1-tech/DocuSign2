# Driver Compliance Automation

An Apple-inspired internal operations prototype for managing driver onboarding packets, checking required compliance records, executing the company signing step, preserving completion artifacts, and routing the finished bundle to a driver's DataTruck profile.

Version 0.2 makes every dashboard control respond in a static Render deployment. Summary cards open filtered packet views, advanced filters work, prepared demo packets persist in the browser, and provider/automation controls fall back to an explicit local simulation when no backend is deployed.

## Technology

- Interface: React, TypeScript, Vite, and Lucide icons
- Backend: Node.js, TypeScript, Hono, protected JSON API routes
- Providers: replaceable DocuSign and DataTruck adapters, currently in mock mode
- Current storage: in-memory prototype data and browser demo data

## Run locally

Requirements: a current Node.js LTS release and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

The interface opens at `http://localhost:5173`; Vite proxies API calls to the backend at `http://127.0.0.1:8787`.

## Build and verify

```bash
npm run build
npm run test:backend
```

The backend smoke test checks provider status, packet validation, the incomplete-document block, the successful mock workflow, and audit events.

## API boundary

The browser calls only `/api/*`. Provider credentials belong on the server and must never be exposed through `VITE_*` variables or client code.

When `/api/health` is unavailable, the interface switches to **Static demo** mode. This mode stores only mock packet state in the current browser and never sends documents or signature actions to DocuSign or DataTruck.

Current routes:

- `GET /api/health`
- `POST /api/packets`
- `POST /api/packets/:packetId/documents`
- `POST /api/packets/:packetId/execute`
- `POST /api/integrations/:provider/test`
- `GET /api/audit-events`

## Before production

This is a functional prototype, not yet a production signing system. Production rollout still needs:

1. Written approval for the exact company-signature method and a DocuSign-supported execution flow.
2. DocuSign OAuth/service-account configuration and a live adapter implementing `SignatureProvider`.
3. A confirmed DataTruck driver-document upload endpoint and a live adapter implementing `TmsProvider`.
4. Durable encrypted object storage and a relational database instead of in-memory state.
5. Company identity provider login, roles, least-privilege permissions, and tamper-evident audit retention.
6. Malware scanning, PDF validation, backup/restore, monitoring, rate limits, and a deployment security review.
7. A compliance professional's review of the document checklist, separation rules, retention periods, and state/company-specific forms.

The automation intentionally blocks company execution whenever any required document is missing or still under review. Keep the provider's untouched signed original and completion certificate; generate any combined operational packet as a separate derivative file.
