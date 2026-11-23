# PersonasCreator — Decision Log

This file records every significant technology, architecture, and product scope decision.

**Rules:**
- One entry per decision.
- Entries are append-only. Do not edit or delete past entries.
- Any change to the agreed stack, schema, or feature set requires an entry here before it takes effect.
- If a change is proposed and declined, record it anyway with the reason for rejection.

Format for each entry:
```
## DEC-NNN — <Short title>
Date: YYYY-MM-DD
Status: ACCEPTED | REJECTED | SUPERSEDED BY DEC-XXX
Proposed by: <who raised it>
Decision: <what was decided>
Reason: <why>
Impact: <what changes as a result>
```

---

## DEC-001 — Use Next.js App Router (not Pages Router)
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Architecture review  
Decision: Use Next.js App Router for all frontend pages.  
Reason: App Router is the current Next.js default and aligns with the TypeScript-first approach. It provides better layout composition for the brand/influencer split views.  
Impact: All pages live under `apps/frontend/app/`. No `pages/` directory. `useClient` directive required for components that use React hooks.

---

## DEC-002 — Store JWT in httpOnly cookie, not localStorage
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Security review  
Decision: JWT is stored in an `httpOnly`, `SameSite=Strict` cookie set by the backend on login.  
Reason: localStorage is accessible to JavaScript and vulnerable to XSS. httpOnly cookies are not.  
Impact: Frontend never reads the token directly. All API requests include `credentials: 'include'`. Cookie flags in development: `secure: false`, `sameSite: 'lax'`. Production: `secure: true`, `sameSite: 'strict'`.

---

## DEC-003 — Use JSONB for submission metrics
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Database design  
Decision: `submissions.metrics` is a `JSONB` column storing `{ metricName: value }` pairs.  
Reason: The set of metrics is defined per campaign via `performance_targets`. A fixed column-per-metric schema would require a migration each time a new metric type is added and would have many NULL columns per row. JSONB stores exactly what was submitted and is queryable.  
Impact: Assessment engine reads from this column by key lookup against the campaign's targets. No additional migration needed to add new metric types.

---

## DEC-004 — Rename AssessmentResult enum to AssessmentOutcome in Prisma schema
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Database design review  
Decision: The Prisma enum for assessment outcomes is named `AssessmentOutcome`, not `AssessmentResult`.  
Reason: Prisma does not allow an enum and a model to share the same name. The draft schema in `database.md` had this collision. The model retains the name `AssessmentResult`; the enum is renamed.  
Impact: `AssessmentResult.result` field type is `AssessmentOutcome`. The narrative in `database.md` uses `AssessmentResult` for both; the Prisma schema is authoritative.

---

## DEC-005 — Use local filesystem for evidence file storage in MVP
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Architecture review  
Decision: Evidence files are stored on the backend server's local filesystem under a directory set by the `UPLOAD_PATH` environment variable.  
Reason: S3 or similar object storage adds an external dependency and credential management overhead that is not justified for a 14-day MVP. The `UPLOAD_PATH` env var means migration to S3 post-MVP requires only a new storage adapter, not API changes.  
Impact: The `uploads/` directory must exist before the backend starts. It is excluded from Git (a `.gitkeep` file keeps the directory tracked). Files are named by UUID to prevent collisions and path traversal.

---

## DEC-006 — Use Ethereum Sepolia testnet (not mainnet)
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Architecture review  
Decision: All blockchain interactions use the Ethereum Sepolia testnet throughout the MVP.  
Reason: Mainnet requires real ETH. MVP is a demonstration; testnet is correct for this phase.  
Impact: `SEPOLIA_RPC_URL` points to a Sepolia RPC endpoint (Alchemy or Infura). Mainnet deployment is deferred. Contract address stored in `REPORT_REGISTRY_ADDRESS` env var.

---

## DEC-007 — Blockchain recording is optional at runtime
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Architecture review  
Decision: If the Sepolia RPC call fails or times out (45-second threshold), the report is finalized and stored with `chainStatus = PENDING`. A cron job retries every 5 minutes up to 12 times before setting `FAILED`. The application never blocks on the blockchain call.  
Reason: Sepolia is a public testnet and can be congested or unreachable. The core application must not fail because of testnet instability.  
Impact: `BlockchainModule` is a background concern. Reports are always accessible regardless of chain status. UI shows chain status badge: `NOT_SUBMITTED | PENDING | CONFIRMED | FAILED`.

---

## DEC-008 — One report per campaign; report is immutable after CONFIRMED
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Product design  
Decision: There is exactly one `Report` row per campaign (enforced by UNIQUE constraint on `reports.campaign_id`). Once `chainStatus = CONFIRMED`, the service layer rejects any update to the report.  
Reason: The integrity guarantee depends on the report not changing after the hash is committed. Mutating a confirmed report would break the hash comparison.  
Impact: If a brand wants to update the report after confirmation, they cannot. This edge case is intentional and should be documented in the UI.

---

## DEC-009 — Verification endpoint is public (no authentication required)
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Product design  
Decision: `POST /verification/check` requires no authentication. Rate-limited to 20 requests per minute per IP.  
Reason: The purpose of the verification page is to allow any third party to confirm a report's integrity without needing a PersonasCreator account. Requiring login would defeat this purpose.  
Impact: The endpoint accepts any JSON input. Malformed input returns `PARSE_ERROR`. Unknown campaign IDs return `NOT_FOUND`. Both results are logged to `verification_logs`.

---

## DEC-010 — Assessment re-run replaces previous results
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Database design  
Decision: Running assessment deletes all existing `AssessmentResult` rows for the campaign and writes new ones within a single Prisma transaction.  
Reason: Accumulating stale results would complicate the report (which result set is current?). Replacement is simpler and the `assessed_at` timestamp records when the results were produced.  
Impact: Assessment is not append-only. Historical assessment runs are not preserved. Post-MVP: consider an `assessment_runs` table if audit history is needed.

---

## DEC-011 — No real email delivery in development
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Development planning  
Decision: In development, use Ethereal Email (https://ethereal.email) as a fake SMTP server. Invitation emails are viewable at the Ethereal web UI without reaching any real inbox.  
Reason: Configuring a real email provider (SendGrid, SES) adds credential setup time that is not needed for the MVP demo. The invitation flow works identically; only delivery changes.  
Impact: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` env vars point to Ethereal credentials in development. Production values are separate and not committed.

---

## DEC-012 — `storagePath` excluded from all API serialization
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Security review  
Decision: The `EvidenceFile.storagePath` field is decorated with `@Exclude()` in the NestJS response class, ensuring it never appears in any API response.  
Reason: The server-side storage path could expose directory structure and facilitate path traversal attempts if returned to clients. Clients request files by UUID through the authenticated `/evidence/:id/file` endpoint.  
Impact: Any code that serializes `EvidenceFile` entities must use `ClassSerializerInterceptor` or manually omit `storagePath`.

---

## DEC-013 — Deferred: Gemini AI integration
Date: 2026-11-23  
Status: REJECTED  
Proposed by: Initial brainstorming  
Decision: Gemini AI is not integrated into the MVP.  
Reason: AI analysis of screenshots or fraud detection is not a core requirement for the hash integrity workflow. It adds an external API dependency and complexity that cannot be delivered reliably in 14 days.  
Impact: None. The platform assesses metrics through direct numerical comparison. AI analysis may be added post-MVP.

---

## DEC-014 — `verification_logs.campaign_id` has no foreign key
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Database design  
Decision: `verification_logs.campaign_id` is a nullable `VARCHAR(36)`, not a foreign key to `campaigns`.  
Reason: The verification endpoint is public and must accept requests for campaign IDs that do not exist in the database (the correct response is `NOT_FOUND`). A FK constraint would cause Postgres to reject the insert when the campaign ID is unknown.  
Impact: Verification log queries must use string comparison, not a join. Data integrity for this column is enforced by application logic, not the database.

---

## DEC-015 — Technology rules confirmed and locked
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Project owner  
Decision: The following stack is confirmed final. No substitutions without explicit approval and a new DECISIONS.md entry.

| Layer | Technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS |
| Backend | NestJS, TypeScript, REST API |
| Database | PostgreSQL, Prisma ORM |
| Blockchain | Solidity, Hardhat, Ethers.js, Ethereum Sepolia |
| Version control | Git |

Additional binding rules confirmed:
- System must remain modular and simple. No unnecessary microservices or abstractions.
- Secrets (JWT secret, private key, RPC URL, DB credentials) must never appear in frontend code or any committed file.
- Raw evidence files (screenshots, PDFs) stay on the backend filesystem — never on-chain.
- Personal information (names, emails, metric values) is never written to the blockchain.
- On-chain data is limited to: campaign UUID, SHA-256 report hash, block timestamp, recorder address.

Reason: Explicit confirmation from project owner. Locking prevents silent drift during development.  
Impact: Any proposed change to the above requires a new DECISIONS.md entry and approval before work begins.

---

## DEC-016 — Development process rules confirmed and locked
Date: 2026-11-23  
Status: ACCEPTED  
Proposed by: Project owner  
Decision: The following process rules apply to every development session without exception.

1. **Build in small milestones.** Each task produces a testable unit of working software before the next task begins. No large undivided implementation blocks.
2. **Explain code before or while implementing it.** State what a module, service, or function does and why before writing it. No unexplained code drops.
3. **Test each feature before moving forward.** A feature is not complete until it has been manually tested (or unit tested where specified in the plan). The next feature does not start until the current one passes.
4. **Do not invent successful test results.** If a test fails, record the actual failure. Do not report a feature as working until it demonstrably is.
5. **Do not silently change the approved architecture.** Any deviation from `docs/MASTER_PLAN.md` or the agreed stack requires a DECISIONS.md entry first.
6. **Update `docs/PROGRESS.md` after each session.** Record completed tasks, actual test results, any new known issues, and the exact next action.
7. **Keep the 14-day deadline in mind.** Scope creep is refused. Features not in `docs/MASTER_PLAN.md` are deferred without discussion unless the deadline is extended.

Reason: Explicit confirmation from project owner. These rules prevent the most common failure modes in time-boxed student projects: untested code, silent rework, and scope expansion.  
Impact: Every session follows this process. Violations (e.g. marking a feature complete without testing it) are recorded as issues in PROGRESS.md, not silently accepted.

---

*Add new entries below this line. Never edit entries above it.*
