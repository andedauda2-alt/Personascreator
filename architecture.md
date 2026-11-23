# PersonasCreator — Technical Architecture

**Version:** 0.1  
**Status:** Working document  
**Stack:** Next.js · NestJS · PostgreSQL · Prisma · Solidity · Hardhat · Ethers.js

---

## 1. System Overview

The system has four physical layers: a browser client, a backend API server, a PostgreSQL database, and the Ethereum Sepolia testnet. File storage sits alongside the database on the same server in the MVP; it can be migrated to object storage later without touching the API contract.

```
┌─────────────────────────────────────────┐
│           Browser (Next.js)             │
│   Brand Dashboard | Influencer Dashboard│
│   Verification Page                     │
└──────────────────┬──────────────────────┘
                   │ HTTPS / REST
┌──────────────────▼──────────────────────┐
│           NestJS API Server             │
│  Auth · Campaigns · Submissions         │
│  Reports · Blockchain · Verification    │
└────────┬─────────────────────┬──────────┘
         │                     │
┌────────▼────────┐   ┌────────▼────────┐
│   PostgreSQL    │   │  Local File     │
│   via Prisma    │   │  Storage        │
│   (app data)    │   │  (evidence)     │
└─────────────────┘   └─────────────────┘
                             │
                   ┌─────────▼─────────┐
                   │  Ethereum Sepolia  │
                   │  (hash registry)   │
                   └───────────────────┘
```

**A note on the proposed stack:** The proposed stack is appropriate and there is no reason to replace any technology. Next.js and NestJS are both TypeScript-first, well-documented, and straightforward to run together. The one risk worth naming: NestJS has more boilerplate than Express, which costs time. The mitigation is to use the NestJS CLI to generate all scaffolding and not write module/controller/service files by hand.

---

## 2. Component Responsibilities

### 2.1 Frontend — Next.js + TypeScript + Tailwind CSS

The frontend is a standard Next.js application using the App Router. It is responsible only for rendering data and calling the API. No business logic, no secret handling, no blockchain calls originate here.

| Page / Area | Responsibility |
|---|---|
| `/auth/login`, `/auth/register` | Credential forms; sets httpOnly session cookie via API |
| `/dashboard` (brand) | Campaign list, create campaign, view status |
| `/dashboard` (influencer) | Invited campaigns, submission form |
| `/campaigns/[id]` (brand view) | Campaign detail, evidence review, finalize action |
| `/campaigns/[id]` (influencer view) | Campaign brief, submission form, submission history |
| `/reports/[id]` | Finalized report view with hash and blockchain details |
| `/verify` | Public page; upload JSON → see Verified / Altered / Not Found |

**State management:** React Query (TanStack Query) for server state. No global client state store needed in the MVP.

**Authentication:** The frontend stores no tokens in localStorage. The API sets a `httpOnly` cookie on login. All requests include credentials automatically.

---

### 2.2 Backend — NestJS + TypeScript

The backend exposes a REST API. Each feature area is a NestJS module. Modules are independent; they communicate through injected services, not direct HTTP calls.

| Module | Responsibility |
|---|---|
| `AuthModule` | Registration, login, logout, JWT/session management, guards |
| `UsersModule` | User profile read/update; referenced by other modules |
| `CampaignsModule` | CRUD for campaigns, status transitions, target definitions |
| `InvitationsModule` | Create and accept invitations; associate influencer with campaign |
| `SubmissionsModule` | Receive post URLs, metric values, trigger file upload |
| `EvidenceModule` | File upload, storage, retrieval; enforces size limits |
| `AssessmentModule` | Compare submitted metrics against targets; write results |
| `ReportsModule` | Compile canonical JSON report; generate human-readable view |
| `BlockchainModule` | Compute SHA-256 hash; call smart contract; store txid |
| `VerificationModule` | Accept report JSON; recompute hash; query on-chain record |

The `BlockchainModule` is **optional at runtime**. If Sepolia is unreachable, the report is finalized and stored; the blockchain status is set to `PENDING` and retried asynchronously. The rest of the application continues to function.

---

### 2.3 Smart Contract — Solidity + Hardhat

A single contract, `ReportRegistry.sol`, deployed once to Sepolia. It stores nothing except a mapping from campaign ID to report hash and timestamp. No funds, no access control beyond the deployer wallet.

```
ReportRegistry
  mapping(string campaignId => Record) records
  
  struct Record {
    bytes32  reportHash
    uint256  timestamp
    address  recorder
  }
  
  function record(string campaignId, bytes32 reportHash) external onlyOwner
  function getRecord(string campaignId) external view returns (Record)
```

The deployer private key lives only in a `.env` file on the backend server. It is never sent to the frontend.

---

### 2.4 File Storage — Local Filesystem (MVP)

Uploaded evidence files are stored in a directory on the backend server (`/uploads/evidence/`). Files are named by a UUID to prevent path traversal. The API serves them behind an authenticated endpoint — no direct public URL.

The file storage path is an environment variable so it can be pointed at an S3 bucket post-MVP without code changes.

---

## 3. Data Flow

### 3.1 Campaign Creation

```
Brand fills form → POST /campaigns
  → CampaignsModule validates request
  → Prisma writes Campaign + PerformanceTarget rows
  → Returns campaign ID and status: DRAFT
```

### 3.2 Influencer Invitation and Acceptance

```
Brand enters email → POST /campaigns/:id/invitations
  → InvitationsModule creates Invitation row (status: PENDING)
  → Email sent with invitation link (token in URL)

Influencer clicks link → GET /invitations/accept?token=...
  → InvitationsModule validates token
  → If new user: redirect to register with token preserved
  → Invitation status → ACCEPTED; CampaignParticipant row created
```

### 3.3 Evidence Submission

```
Influencer fills submission form:
  → POST /submissions (post URLs + metric values)
     → SubmissionsModule writes Submission row
  → POST /submissions/:id/evidence (multipart file)
     → EvidenceModule validates type and size
     → Saves file to disk; writes EvidenceFile row

Submission is immutable after creation.
A new submission creates a new Submission row (version N+1).
```

### 3.4 Assessment

```
Brand triggers review → POST /campaigns/:id/assess
  (or runs automatically when brand moves campaign to UNDER_REVIEW)
  → AssessmentModule loads PerformanceTargets and latest Submissions
  → For each target: compare submitted value → write AssessmentResult row
     (MET | PARTIALLY_MET | NOT_MET)
  → Flags written for: missing evidence, out-of-window submission
  → Returns assessment summary
```

### 3.5 Report Generation and Blockchain Recording

```
Brand clicks "Finalize" → POST /reports/finalize/:campaignId
  → ReportsModule assembles canonical Report JSON (deterministic key order)
  → Stores Report row in DB (json field + status: DRAFT)
  → BlockchainModule:
      1. SHA-256 hash of JSON string (Node crypto module)
      2. Calls ReportRegistry.record(campaignId, hash) on Sepolia
      3. Waits for 1 confirmation (timeout: 45 s)
      4. If success: writes txHash to Report row; status → FINALIZED
      5. If timeout/error: status → PENDING_CHAIN; scheduled retry (every 5 min)
  → Returns report ID
```

### 3.6 Verification

```
User uploads JSON on /verify → POST /verification/check
  → VerificationModule recomputes SHA-256 of submitted JSON
  → Calls ReportRegistry.getRecord(campaignId) on Sepolia (read-only, no gas)
  → Compares hashes
  → Returns: VERIFIED | ALTERED | NOT_FOUND
```

---

## 4. API Module Breakdown

Base path: `/api/v1`

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Create account (brand or influencer) |
| POST | `/auth/login` | Login; sets session cookie |
| POST | `/auth/logout` | Clears session |
| GET | `/auth/me` | Current user profile |

### Campaigns
| Method | Path | Access |
|---|---|---|
| POST | `/campaigns` | Brand |
| GET | `/campaigns` | Brand (own campaigns) |
| GET | `/campaigns/:id` | Brand (owner) or Influencer (invited) |
| PATCH | `/campaigns/:id` | Brand (owner, status: DRAFT only) |
| POST | `/campaigns/:id/status` | Brand (owner, valid transitions only) |

### Invitations
| Method | Path | Access |
|---|---|---|
| POST | `/campaigns/:id/invitations` | Brand (owner) |
| GET | `/invitations/accept` | Public (token in query) |

### Submissions
| Method | Path | Access |
|---|---|---|
| POST | `/submissions` | Influencer (campaign participant) |
| GET | `/submissions?campaignId=` | Brand (owner) or Influencer (own) |
| GET | `/submissions/:id` | Brand (owner) or Influencer (submitter) |

### Evidence
| Method | Path | Access |
|---|---|---|
| POST | `/submissions/:id/evidence` | Influencer (submitter) |
| GET | `/evidence/:id/file` | Brand (owner) or Influencer (submitter) |

### Assessment
| Method | Path | Access |
|---|---|---|
| POST | `/campaigns/:id/assess` | Brand (owner) |
| GET | `/campaigns/:id/assessment` | Brand (owner) |

### Reports
| Method | Path | Access |
|---|---|---|
| POST | `/reports/finalize/:campaignId` | Brand (owner) |
| GET | `/reports/:id` | Brand (owner) or Influencer (campaign participant) |
| GET | `/reports/:id/download` | Brand (owner) or Influencer (campaign participant) |

### Verification
| Method | Path | Access |
|---|---|---|
| POST | `/verification/check` | Public |

---

## 5. Database Schema

Managed by Prisma. All IDs are UUIDs.

```
User
  id            UUID PK
  email         String UNIQUE
  passwordHash  String
  role          Enum (BRAND | INFLUENCER)
  name          String
  createdAt     DateTime

Campaign
  id            UUID PK
  ownerId       UUID → User
  name          String
  description   String
  platform      String          (instagram | tiktok | youtube | twitter)
  startDate     DateTime
  endDate       DateTime
  budget        Decimal
  status        Enum (DRAFT | ACTIVE | UNDER_REVIEW | FINALIZED)
  createdAt     DateTime

PerformanceTarget
  id            UUID PK
  campaignId    UUID → Campaign
  metricName    String          (reach | impressions | engagementRate | clicks)
  operator      Enum (GTE | LTE | EQ)
  targetValue   Decimal

CampaignParticipant
  id            UUID PK
  campaignId    UUID → Campaign
  userId        UUID → User
  joinedAt      DateTime

Invitation
  id            UUID PK
  campaignId    UUID → Campaign
  invitedEmail  String
  token         String UNIQUE
  status        Enum (PENDING | ACCEPTED | EXPIRED)
  createdAt     DateTime
  expiresAt     DateTime

Submission
  id            UUID PK
  campaignId    UUID → Campaign
  submitterId   UUID → User
  postUrls      String[]
  metrics       Json            ({ reach: 52000, engagementRate: 3.4, ... })
  version       Int             (increments per campaign+submitter)
  submittedAt   DateTime

EvidenceFile
  id            UUID PK
  submissionId  UUID → Submission
  fileName      String
  storagePath   String          (server-side path, never exposed directly)
  mimeType      String
  sizeBytes     Int
  uploadedAt    DateTime

AssessmentResult
  id            UUID PK
  campaignId    UUID → Campaign
  submissionId  UUID → Submission
  targetId      UUID → PerformanceTarget
  result        Enum (MET | PARTIALLY_MET | NOT_MET)
  flag          String?         (nullable; reason for any flag raised)
  assessedAt    DateTime

Report
  id            UUID PK
  campaignId    UUID → Campaign UNIQUE
  reportJson    Json            (canonical report document)
  reportHash    String?         (SHA-256 hex; set after finalization)
  txHash        String?         (Sepolia transaction hash)
  chainStatus   Enum (NOT_SUBMITTED | PENDING | CONFIRMED | FAILED)
  finalizedAt   DateTime?
  createdAt     DateTime
```

**Key design decisions:**
- `reportJson` is stored in Postgres as a `Json` column. The canonical string used for hashing is derived by serializing with sorted keys — this is enforced in the ReportsModule, not by the database.
- `storagePath` is never returned in API responses. The API returns a file ID; clients request the file through the authenticated `/evidence/:id/file` endpoint.
- Invitation tokens are generated with `crypto.randomBytes(32)` and expire after 7 days.

---

## 6. Blockchain Integration

### Contract deployment
- Written in Solidity `^0.8.20`.
- Developed and tested locally with Hardhat.
- Deployed once to Sepolia using a Hardhat deployment script.
- Contract address stored in `REPORT_REGISTRY_ADDRESS` environment variable on the backend.

### Backend interaction (BlockchainModule)
- Uses `ethers.js` v6 on the backend only.
- A `JsonRpcProvider` connects to Sepolia via an Alchemy or Infura RPC URL stored in `SEPOLIA_RPC_URL`.
- A `Wallet` is loaded from `DEPLOYER_PRIVATE_KEY` (env var). This wallet is the `onlyOwner` caller.
- Neither the private key nor the RPC URL is ever sent to the frontend or logged.

### Resilience
- `record()` call is wrapped in a try/catch with a 45-second timeout.
- On failure, `Report.chainStatus` is set to `PENDING`. A NestJS `@Cron` job retries every 5 minutes (max 12 retries over 1 hour).
- After 12 failed retries, status is set to `FAILED` and the report remains accessible with a warning that blockchain recording did not complete.
- Read-only calls (`getRecord()` for verification) use a separate provider and do not require a wallet — these fail gracefully with a `NOT_FOUND` result if Sepolia is unreachable.

### What goes on-chain
```
campaignId  string   (the internal UUID — not user data)
reportHash  bytes32  (SHA-256 of the canonical JSON)
timestamp   uint256  (block timestamp)
recorder    address  (deployer wallet address)
```

Nothing else. No names, emails, metric values, or file references.

---

## 7. Security Considerations

### Authentication
- Passwords hashed with `bcrypt` (cost factor 12).
- Sessions implemented with signed JWTs stored in `httpOnly`, `Secure`, `SameSite=Strict` cookies.
- JWT secret stored in `JWT_SECRET` env var (minimum 32 random bytes).
- Token expiry: 24 hours for MVP.

### Authorization
- Every NestJS route that returns user data is guarded by a `JwtAuthGuard` and a `RolesGuard`.
- Campaign ownership and participant membership are checked in the service layer, not just the controller.
- An influencer can only read their own submissions. A brand can only read campaigns they own.

### File uploads
- Multer middleware validates MIME type against an allowlist: `image/png`, `image/jpeg`, `application/pdf`.
- Maximum file size: 10 MB per file, enforced before the file is written to disk.
- Files are stored with UUID names in a directory outside the web root.
- File retrieval goes through an authenticated API endpoint that reads the file from disk and streams it to the client.

### API
- All inputs validated with `class-validator` and `class-transformer` DTOs in NestJS.
- Rate limiting on auth endpoints: 10 requests per minute per IP (`@nestjs/throttler`).
- CORS restricted to the frontend origin (`FRONTEND_URL` env var).
- Helmet middleware sets standard security headers.

### Secrets
- All secrets (database URL, JWT secret, private key, RPC URL, contract address) are in environment variables.
- A `.env.example` file documents required variables without values.
- `.env` is in `.gitignore`.

### Blockchain private key
- The deployer wallet holds only the minimum Sepolia ETH needed for gas (testnet — no real value).
- The key is loaded only in `BlockchainModule` and never logged or returned in any API response.

---

## 8. Development Order

The 14-day plan sequences work so each day produces something runnable, and the blockchain piece is integrated late enough that all core functionality is testable without it.

### Days 1–2: Foundation
- Initialize monorepo: `apps/frontend` (Next.js), `apps/backend` (NestJS), `contracts/` (Hardhat).
- Configure TypeScript, ESLint, Prettier across all three.
- Set up PostgreSQL locally (Docker or native). Configure Prisma with initial schema.
- Run first migration. Confirm Prisma client generates correctly.
- Implement `AuthModule`: register, login, logout, JWT cookie, `JwtAuthGuard`, `RolesGuard`.
- Frontend: login and register pages, cookie-based session, redirect to dashboard.

### Days 3–4: Campaigns and Invitations
- Backend: `CampaignsModule` — full CRUD, status machine, `PerformanceTarget` creation.
- Backend: `InvitationsModule` — create invitation, token generation, accept endpoint.
- Frontend: brand dashboard (campaign list, create campaign form).
- Frontend: influencer invitation acceptance flow, register-with-token.
- Test: brand creates campaign; invites influencer; influencer accepts and sees campaign brief.

### Days 5–6: Submissions and Evidence
- Backend: `SubmissionsModule` — create submission, metric entry, immutability enforcement.
- Backend: `EvidenceModule` — Multer file upload, UUID naming, authenticated file retrieval.
- Frontend: influencer submission form (post URLs, metric fields, file upload).
- Frontend: brand evidence review view (list submissions, view uploaded files).
- Test: influencer submits URL + metrics + screenshot; brand views it.

### Days 7–8: Assessment and Reports
- Backend: `AssessmentModule` — compare metrics against targets, write results, generate flags.
- Backend: `ReportsModule` — assemble canonical JSON, store in DB, human-readable view endpoint.
- Frontend: brand assessment view (Met / Partially Met / Not Met per target, flags).
- Frontend: report view page (campaign summary, submission details, assessment results).
- Test: brand runs assessment; reviews results; generates report; views report JSON.

### Days 9–10: Smart Contract and Blockchain Module
- Write and test `ReportRegistry.sol` with Hardhat (unit tests, local Hardhat network).
- Deploy contract to Sepolia; record contract address.
- Backend: `BlockchainModule` — hash computation, `record()` call, retry cron, status tracking.
- Wire finalize action in `ReportsModule` to `BlockchainModule`.
- Frontend: show chain status and txHash on report view.
- Test: finalize report → Sepolia tx confirmed → txHash shown in UI.

### Days 11–12: Verification and Access Control Hardening
- Backend: `VerificationModule` — accept JSON, recompute hash, call `getRecord()`, return result.
- Frontend: `/verify` public page — JSON upload, result display with plain-language explanation.
- End-to-end access control review: attempt cross-user data access, confirm all 403s are correct.
- Test: verified report passes; modified report returns ALTERED; unknown campaign returns NOT_FOUND.

### Days 13–14: Polish, Edge Cases, Demo Prep
- Error handling: global NestJS exception filter, frontend error boundaries.
- Loading states, empty states, and form validation messages.
- Blockchain resilience test: simulate Sepolia timeout; confirm app continues; confirm retry works.
- Run the full workflow end to end twice from a clean database.
- Document environment setup in `README.md`.
- Record or rehearse demo walkthrough.

---

## 9. Project Structure

```
PersonasCreator/
├── apps/
│   ├── frontend/               # Next.js app
│   │   ├── app/                # App Router pages and layouts
│   │   ├── components/         # Shared UI components
│   │   ├── lib/                # API client, auth helpers
│   │   └── ...
│   └── backend/                # NestJS app
│       ├── src/
│       │   ├── auth/
│       │   ├── users/
│       │   ├── campaigns/
│       │   ├── invitations/
│       │   ├── submissions/
│       │   ├── evidence/
│       │   ├── assessment/
│       │   ├── reports/
│       │   ├── blockchain/
│       │   ├── verification/
│       │   └── main.ts
│       ├── prisma/
│       │   └── schema.prisma
│       └── ...
├── contracts/                  # Hardhat project
│   ├── contracts/
│   │   └── ReportRegistry.sol
│   ├── scripts/
│   │   └── deploy.ts
│   ├── test/
│   │   └── ReportRegistry.ts
│   └── hardhat.config.ts
├── .env.example
├── .gitignore
└── README.md
```

---

## 10. Environment Variables

```bash
# Backend
DATABASE_URL=postgresql://user:password@localhost:5432/personascreator
JWT_SECRET=<32+ random bytes, hex encoded>
FRONTEND_URL=http://localhost:3000

# File storage
UPLOAD_PATH=./uploads/evidence

# Blockchain
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/<key>
DEPLOYER_PRIVATE_KEY=<hex private key, no 0x prefix>
REPORT_REGISTRY_ADDRESS=<deployed contract address>

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
# Note: NEXT_PUBLIC_ variables are visible in the browser.
# They must never contain secrets.
```

---

*Architecture is complete. The next document is the task breakdown and implementation guide.*
