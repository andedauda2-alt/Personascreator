# PersonasCreator — Master Plan

**Project start:** Day 1  
**Deadline:** Day 14  
**Daily commitment:** 5–6 hours  
**Status:** Pre-development (planning complete)

This document is the single source of truth for scope, architecture, and schedule. Changes to any section require a matching entry in `DECISIONS.md` before they take effect.

---

## Product Summary

PersonasCreator is an independent campaign verification platform. Brands define campaign deliverables and performance targets. Influencers submit evidence of what they delivered. The platform assesses results and produces a finalized report whose SHA-256 hash is recorded on Ethereum Sepolia, creating a tamper-evident audit trail.

**The hash proves the report has not been changed since recording. It does not prove that any metric reflects genuine human engagement.** This distinction must appear in every report view and every explanation of the verification feature.

---

## Agreed Technology Stack

| Layer | Technology | Version target |
|---|---|---|
| Frontend | Next.js (App Router) | 14.x |
| Frontend language | TypeScript | 5.x |
| Frontend styling | Tailwind CSS | 3.x |
| Backend framework | NestJS | 10.x |
| Backend language | TypeScript | 5.x |
| API style | REST | — |
| Database | PostgreSQL | 16.x |
| ORM | Prisma | 5.x |
| Smart contract language | Solidity | ^0.8.20 |
| Contract toolchain | Hardhat | 2.x |
| Blockchain library | Ethers.js | v6 |
| Blockchain network | Ethereum Sepolia testnet | — |
| Version control | Git + GitHub | — |
| IDE | Kiro IDE | — |

**Stack is locked.** Any change requires an entry in `DECISIONS.md` with a justification.

---

## User Roles

| Role | Capabilities |
|---|---|
| **Brand** | Create campaigns, define targets, invite influencers, review submissions, trigger assessment, finalize reports |
| **Influencer** | Accept invitations, submit post URLs and metrics, upload evidence files |
| **System** | Run assessment, generate reports, record hashes, retry blockchain submissions |

Roles deferred beyond MVP: Agency (multi-brand), Admin console.

---

## Core Features (MVP Scope)

### 1. Authentication
- Email + password registration and login
- JWT stored in `httpOnly` cookie (never localStorage)
- Role-based access control (`BRAND` / `INFLUENCER`)
- Separate dashboard views per role

### 2. Campaign Management
- Brand creates campaign: name, description, platform, start/end dates, budget (NGN), performance targets
- Campaign status machine: `DRAFT → ACTIVE → UNDER_REVIEW → FINALIZED` (no backwards transitions)
- Brand can edit campaign only while in `DRAFT`

### 3. Invitations
- Brand invites influencer by email
- Invitation token (32 random bytes, 7-day expiry) sent in email link
- Influencer registers or logs in and accepts; `CampaignParticipant` row created
- Duplicate invitations (same email + campaign) rejected with 409

### 4. Submissions
- Influencer submits one or more post URLs + metric values + optional notes
- Submissions are immutable; re-submission creates a new versioned row
- Influencer uploads evidence files (PNG, JPEG, PDF; max 10 MB each; max 5 per submission)
- File paths never exposed in API responses

### 5. Assessment Engine
- Brand triggers assessment; platform compares each submitted metric against each campaign target
- Results: `MET | PARTIALLY_MET | NOT_MET | MISSING`
- Flags written for: missing metrics, no evidence files uploaded, submission outside campaign window
- Re-running assessment replaces previous results

### 6. Report Generation
- Brand finalizes campaign; platform assembles canonical JSON report with deterministic key ordering
- Report contains: campaign metadata, brand info, targets, all submissions (with evidence file count), assessment results, integrity note
- SHA-256 hash of canonical JSON string computed and stored

### 7. Blockchain Recording
- Hash + campaign UUID written to `ReportRegistry.sol` on Ethereum Sepolia
- One confirmation required; 45-second timeout
- On timeout/failure: `chainStatus = PENDING`; cron job retries every 5 minutes (max 12 retries)
- Application functions normally while blockchain status is `PENDING`

### 8. Report Verification
- Public endpoint and UI page: submit report JSON → platform recomputes hash → compares to on-chain record
- Results: `VERIFIED | ALTERED | NOT_FOUND | PARSE_ERROR`
- Every result includes plain-language explanation of what the hash proves

---

## Features Explicitly Out of Scope (MVP)

Do not implement these. If any are requested during development, record the request in `DECISIONS.md` and decline unless the deadline is extended.

| Feature | Reason |
|---|---|
| Social platform API integrations | Requires platform app review; weeks of lead time |
| Automated fake-follower / bot detection | Requires ML or third-party API |
| Payment processing or escrow | Separate product surface |
| Agency role (multi-brand management) | Multi-tenancy adds schema and auth complexity |
| Mobile application | Out of stack |
| Mainnet Ethereum deployment | Real ETH cost; testnet correct for MVP |
| Exportable compliance PDFs | Report JSON + UI view is sufficient |
| SMS or push notifications | Email is sufficient |
| Zero-knowledge proofs | Advanced cryptography; not needed |
| Cryptocurrency tokens | Out of scope entirely |
| Gemini AI or any AI fraud detection | Not a core requirement |
| Multi-language support | English only for MVP |

---

## Database (13 Tables)

| Table | Purpose |
|---|---|
| `users` | Base identity; `role = BRAND \| INFLUENCER` |
| `brand_profiles` | Extended brand data (1:1 with users) |
| `influencer_profiles` | Extended influencer data (1:1 with users) |
| `campaigns` | Campaign records owned by brands |
| `performance_targets` | Per-campaign metric targets (unique per metric per campaign) |
| `invitations` | Time-limited invitation tokens |
| `campaign_participants` | Join table: influencer ↔ campaign (drives access control) |
| `submissions` | Immutable influencer submissions; versioned |
| `evidence_files` | File metadata; `storagePath` never in API responses |
| `assessment_results` | Per-target results from assessment engine |
| `reports` | Canonical JSON report + hash + chain status |
| `blockchain_records` | On-chain transaction details |
| `verification_logs` | Audit log of all public verification checks |

Full schema in `database.md`. Prisma schema in `apps/backend/prisma/schema.prisma` (to be created on Day 1).

**Known issue to fix before first migration:** The `AssessmentResult` enum and `AssessmentResult` model share a name in the draft Prisma schema. Rename the enum to `AssessmentOutcome` before running `prisma migrate dev`.

---

## API Modules (10 NestJS Modules)

| Module | Routes |
|---|---|
| `AuthModule` | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| `UsersModule` | Internal; no public routes |
| `CampaignsModule` | `POST /campaigns`, `GET /campaigns`, `GET /campaigns/:id`, `PATCH /campaigns/:id`, `POST /campaigns/:id/status` |
| `InvitationsModule` | `POST /campaigns/:id/invitations`, `GET /invitations/accept?token=` |
| `SubmissionsModule` | `POST /submissions`, `GET /submissions?campaignId=`, `GET /submissions/:id` |
| `EvidenceModule` | `POST /submissions/:id/evidence`, `GET /evidence/:id/file` |
| `AssessmentModule` | `POST /campaigns/:id/assess`, `GET /campaigns/:id/assessment` |
| `ReportsModule` | `POST /reports/finalize/:campaignId`, `GET /reports/:id`, `GET /reports/:id/download` |
| `BlockchainModule` | Internal; no public routes |
| `VerificationModule` | `POST /verification/check` (public, no auth) |

Base path: `/api/v1`

---

## Smart Contract

**Contract:** `ReportRegistry.sol`  
**Network:** Ethereum Sepolia testnet  
**Deployer:** Backend wallet loaded from `DEPLOYER_PRIVATE_KEY` env var  
**Interface:**
```
record(string campaignId, bytes32 reportHash)   onlyOwner
getRecord(string campaignId)                     view
```
No funds held. No complex logic. Deployer key never sent to frontend.

---

## 14-Day Schedule

| Day | Focus | Critical output |
|---|---|---|
| 1 | Environment + database | Monorepo running; 13 tables migrated |
| 2 | Authentication | Register, login, JWT, role guards |
| 3 | Campaign backend | CRUD, targets, status machine |
| 4 | Campaign UI + invitations | Brand creates campaign in UI; influencer accepts |
| 5 | Submissions backend | Post URL + metric submission API |
| 6 | Evidence file uploads | Upload, validate, authenticated retrieval |
| 7 | Influencer + brand UI | Full submission workflow in browser |
| 8 | Assessment engine | Met / Not Met / Missing results with flags |
| 9 | Report generation | Canonical JSON + SHA-256 hash |
| 10 | Smart contract + blockchain | Hash on Sepolia; retry on failure |
| 11 | Verification service | VERIFIED / ALTERED / NOT_FOUND |
| 12 | End-to-end test + access control audit | Full workflow runs twice from clean DB |
| 13 | Documentation | README complete; project cloneable |
| 14 | Demo prep + rehearsal | Clean run; backup JSON; written demo script |

**Days 13–14 are locked.** They are not overflow days. Features unfinished by end of Day 12 are cut.

---

## Demo Workflow (12 Steps)

The demonstration must complete all 12 steps without error or manual intervention:

1. Brand registers an account
2. Brand creates a campaign with budget and ≥2 performance targets
3. Influencer registers an account
4. Brand invites influencer; influencer accepts
5. Influencer submits a post URL
6. Influencer submits metric values and uploads a screenshot as evidence
7. Brand triggers assessment; platform evaluates metrics against targets
8. Brand finalizes campaign; canonical report is generated
9. Platform computes SHA-256 hash of report
10. Hash is committed to Ethereum Sepolia; transaction confirmed
11. Brand submits report JSON to verification page; result is VERIFIED
12. Brand views final dashboard and report with Etherscan link

---

## Acceptance Criteria

MVP is complete when all of the following are demonstrable without error:

1. Brand creates a campaign; it appears in dashboard with status `DRAFT`
2. Influencer accepts invitation; sees campaign brief
3. Influencer submits post URL + metrics + screenshot; submission timestamped
4. Assessment runs; each target shows `MET`, `NOT_MET`, or `MISSING`
5. Finalization generates a canonical JSON report with a stored SHA-256 hash
6. Sepolia transaction completes within 60 seconds; `txHash` stored
7. Report view shows `txHash`, `reportHash`, and plain-language integrity note
8. Original report JSON → verification page → `VERIFIED`; modified JSON → `ALTERED`
9. Cross-user access returns 401/403/404 as appropriate
10. Full workflow runs end-to-end twice consecutively without crash

---

*Last updated: Day 0 (planning). Update this header whenever a section is changed.*
