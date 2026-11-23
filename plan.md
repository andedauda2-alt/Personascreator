# PersonasCreator — 14-Day MVP Development Plan

**Version:** 0.1  
**Status:** Working document  
**Daily commitment:** 5–6 hours  
**Goal:** A demonstrable end-to-end campaign verification workflow by end of Day 14

---

## Reading this document

Each day has a fixed budget of roughly 5–6 focused hours. Time estimates next to tasks are realistic, not optimistic — they include small detours such as a misconfigured import, a Prisma type error, or a network hiccup. The first two days carry the highest risk; if the environment is set up cleanly, every subsequent day builds on a stable base.

The plan ends on Day 12. Days 13 and 14 are reserved entirely for hardening, rehearsal, and documentation — not for finishing features. Anything unfinished by the end of Day 12 is cut, not carried into demo prep.

---

## Features Deferred Beyond MVP

Confirm these are out of scope before starting. Attempting any of them will compress the timeline.

| Feature | Reason deferred |
|---|---|
| Social platform API integrations (Instagram Graph, TikTok) | Requires app review approval from platforms; weeks of lead time |
| Automated fake-follower / bot detection | Requires ML model or third-party API; not achievable in 14 days |
| Payment processing or escrow | Separate product surface; not core to verification workflow |
| Agency role (multi-brand management) | Multi-tenancy adds schema and auth complexity |
| Mobile application | Out of stack scope |
| Mainnet Ethereum deployment | Testnet is correct for MVP; mainnet costs real ETH |
| Exportable compliance PDFs | Nice-to-have; report JSON + UI view is sufficient for the demo |
| SMS or push notifications | Email is sufficient for MVP |
| Zero-knowledge proofs | Advanced cryptography; not required for hash integrity |
| Cryptocurrency tokens or payments | Out of scope entirely |
| Advanced AI fraud detection (Gemini or similar) | Not a requirement for core functionality |

---

## Day-by-Day Plan

---

### Day 1 — Project Foundation and Environment

**Objective:** A running monorepo with database, backend, and frontend all starting without errors.

**Time budget:** 5–6 hours

#### Tasks

| Task | Est. time |
|---|---|
| Create GitHub repository; initialize monorepo structure (`apps/frontend`, `apps/backend`, `contracts/`) | 20 min |
| Initialize Next.js app (`apps/frontend`) with TypeScript and Tailwind CSS | 20 min |
| Initialize NestJS app (`apps/backend`) with TypeScript using NestJS CLI | 20 min |
| Initialize Hardhat project (`contracts/`) with TypeScript | 15 min |
| Configure ESLint and Prettier across all three packages with shared base config | 30 min |
| Start PostgreSQL (Docker Compose recommended: `docker-compose.yml` with a `postgres:16` service) | 20 min |
| Install Prisma in `apps/backend`; create `prisma/schema.prisma` with the full schema from `database.md` | 60 min |
| Fix the `AssessmentResult` enum/model naming collision (rename enum to `AssessmentOutcome` in Prisma schema) | 10 min |
| Run `prisma migrate dev --name init`; confirm all 13 tables created | 20 min |
| Verify Prisma Client generates without TypeScript errors | 10 min |
| Create `.env` and `.env.example` files; populate all required variables | 20 min |
| Confirm `npm run start:dev` works in backend; `npm run dev` works in frontend | 15 min |
| Commit working state to GitHub | 10 min |

**Deliverables:**
- Repository created and pushed
- All three packages initialize without errors
- PostgreSQL running; all 13 tables migrated
- Both dev servers start cleanly

**Tests required:**
- `prisma migrate status` shows no pending migrations
- `prisma studio` opens and shows all tables

**Risk:** Docker or PostgreSQL port conflicts on Windows. Mitigation: use a non-default port (e.g. `5433`) in Docker Compose and update `DATABASE_URL` accordingly.

---

### Day 2 — Authentication

**Objective:** A working register/login/logout cycle for both roles, with JWT cookies and route guards.

**Time budget:** 5–6 hours

#### Backend tasks

| Task | Est. time |
|---|---|
| Install dependencies: `bcrypt`, `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `cookie-parser`, `helmet`, `@nestjs/throttler`, `class-validator`, `class-transformer` | 15 min |
| Generate `AuthModule`, `UsersModule` with NestJS CLI | 10 min |
| Implement `UsersService`: `findByEmail`, `findById`, `createUser` (hashes password with bcrypt cost 12) | 45 min |
| Implement `AuthService`: `register` (creates User + profile row in transaction), `login` (validate password, return JWT), `getMe` | 60 min |
| Configure `JwtModule` with secret from env; set token expiry to 24 hours | 15 min |
| Implement `JwtAuthGuard` (validates httpOnly cookie) | 30 min |
| Implement `RolesGuard` and `@Roles()` decorator | 20 min |
| Implement `AuthController`: `POST /auth/register`, `POST /auth/login` (sets httpOnly cookie), `POST /auth/logout` (clears cookie), `GET /auth/me` | 40 min |
| Apply `helmet()`, throttle (10 req/min) on auth routes, global `ValidationPipe` | 20 min |
| Write unit tests for `AuthService.register` and `AuthService.login` | 45 min |

#### Frontend tasks

| Task | Est. time |
|---|---|
| Create API client utility in `lib/api.ts` (wraps `fetch` with credentials, base URL from env) | 20 min |
| Build `/auth/register` page: form with name, email, password, role selector | 30 min |
| Build `/auth/login` page: email and password form | 20 min |
| Implement `useAuth` hook (calls `GET /auth/me`; handles 401 → redirect to login) | 25 min |
| Create root layout with auth-aware redirect (brand → `/dashboard/brand`, influencer → `/dashboard/influencer`) | 15 min |

**Deliverables:**
- Brand registers, logs in, sees brand dashboard stub
- Influencer registers, logs in, sees influencer dashboard stub
- `/auth/me` returns 401 when no cookie present
- Unit tests pass for auth service

**Tests required:**
- Register with duplicate email returns 409
- Login with wrong password returns 401
- Accessing a guarded route without a cookie returns 401
- `@Roles(UserRole.BRAND)` guard rejects an influencer token

**Risk:** Cookie configuration on Windows localhost (SameSite, Secure flags). Set `secure: false` and `sameSite: 'lax'` in development; document the production values.

---

### Day 3 — Campaign Management (Backend)

**Objective:** A brand can create, read, and update campaigns with performance targets through the API.

**Time budget:** 5–6 hours

#### Tasks

| Task | Est. time |
|---|---|
| Generate `CampaignsModule` with NestJS CLI | 10 min |
| Define DTOs: `CreateCampaignDto` (name, description, platform, startDate, endDate, budget, targets array), `UpdateCampaignDto`, `UpdateCampaignStatusDto` | 40 min |
| Implement `CampaignsService`: `create` (creates Campaign + PerformanceTargets in a Prisma transaction), `findAllByOwner`, `findOneForOwner`, `update` (only when DRAFT), `transitionStatus` | 90 min |
| Implement status machine: enforce `DRAFT → ACTIVE → UNDER_REVIEW → FINALIZED`; reject backwards transitions | 30 min |
| Implement `CampaignsController`: `POST /campaigns`, `GET /campaigns`, `GET /campaigns/:id`, `PATCH /campaigns/:id`, `POST /campaigns/:id/status` | 40 min |
| All routes guarded with `JwtAuthGuard`; brand-only routes guarded with `@Roles(BRAND)` | 15 min |
| Ownership check in service layer: a brand can only act on campaigns where `ownerId === currentUser.id` | 20 min |
| Write unit tests for status transition logic | 30 min |
| Manual API test with Postman or curl: create campaign, list, get by ID, change status | 30 min |

**Deliverables:**
- `POST /campaigns` creates a campaign with targets; returns 201 with campaign ID
- `GET /campaigns` returns only the authenticated brand's campaigns
- `POST /campaigns/:id/status` correctly enforces the state machine
- An influencer token trying to create a campaign gets 403

**Tests required:**
- Create campaign with `endDate <= startDate` returns 400
- Create campaign with `budget <= 0` returns 400
- Brand cannot access another brand's campaign (returns 404, not 403, to avoid confirming existence)
- Status transitions: DRAFT → FINALIZED (skipping steps) is rejected

**Dependencies:** Day 2 auth must be complete.

---

### Day 4 — Campaign UI and Invitations

**Objective:** Brand dashboard shows and creates campaigns; invitations work end to end.

**Time budget:** 5–6 hours

#### Backend tasks

| Task | Est. time |
|---|---|
| Generate `InvitationsModule` | 10 min |
| Implement `InvitationsService`: `createInvitation` (generates token with `crypto.randomBytes(32)`, sets expiry to +7 days, enforces unique per campaign+email), `acceptInvitation` (validates token, checks expiry, creates `CampaignParticipant` row, marks invitation ACCEPTED) | 75 min |
| Implement `InvitationsController`: `POST /campaigns/:id/invitations` (brand only), `GET /invitations/accept?token=` (public) | 30 min |
| Email sending: install Nodemailer; send invitation email with acceptance link (template: campaign name, link, expiry) | 45 min |
| Write unit test for `acceptInvitation`: expired token returns 410, already-accepted token returns 409 | 25 min |

#### Frontend tasks

| Task | Est. time |
|---|---|
| Install TanStack Query (`@tanstack/react-query`); wrap app in `QueryClientProvider` | 15 min |
| Build brand dashboard (`/dashboard/brand`): campaign list with status badges, "New Campaign" button | 40 min |
| Build campaign creation form: all fields including targets (dynamic add/remove target rows) | 50 min |
| Build campaign detail page (`/campaigns/[id]`, brand view): show brief, targets, status, "Invite Influencer" button | 35 min |
| Build invitation form: email input, submit; show confirmation | 20 min |
| Build invitation acceptance page (`/invitations/accept`): show campaign name, accept button; redirect to influencer dashboard on success | 25 min |

**Deliverables:**
- Brand creates a campaign through the UI; it appears in the dashboard
- Brand invites an influencer by email; email arrives with acceptance link
- Influencer clicks link, registers/logs in, and lands on influencer dashboard showing the campaign

**Tests required:**
- Inviting the same email twice to the same campaign returns 409
- Accepting an expired token (manually set `expiresAt` in the past) returns 410
- After acceptance, `GET /campaigns/:id` from influencer account returns the campaign

**Risk:** Nodemailer configuration for development. Use Ethereal Email (https://ethereal.email) as a fake SMTP server in development — no real email required, messages viewable in a web UI.

---

### Day 5 — Submissions (Backend)

**Objective:** An influencer can submit post URLs, metric values, and notes through the API.

**Time budget:** 5–6 hours

#### Tasks

| Task | Est. time |
|---|---|
| Generate `SubmissionsModule` | 10 min |
| Define `CreateSubmissionDto`: `campaignId`, `postUrls` (array, min 1, each a valid URL), `metrics` (object), `notes` (optional) | 30 min |
| Implement `SubmissionsService`: `create` (verify influencer is a participant, verify campaign is ACTIVE, compute version number, create row), `findByCampaign` (brand: all submissions; influencer: own only), `findOne` (ownership check) | 90 min |
| Implement immutability: `create` increments version; any UPDATE call on an existing submission returns 403 | 20 min |
| Implement `SubmissionsController`: `POST /submissions`, `GET /submissions?campaignId=`, `GET /submissions/:id` | 40 min |
| Write unit tests: submission from non-participant returns 403; submission to DRAFT campaign returns 400; version increments correctly | 40 min |
| Manual API test: submit URL + metrics; retrieve; attempt to submit again (verify version increment) | 20 min |

**Deliverables:**
- Influencer submits a post URL with metric values; returns 201 with submission ID
- `GET /submissions?campaignId=X` from brand returns all submissions for that campaign
- `GET /submissions?campaignId=X` from a different influencer returns only their own submissions
- Version number increments correctly on re-submission

**Tests required:**
- `postUrls` with zero items returns 400
- `postUrls` with a non-URL string returns 400
- Submission to a campaign where user is not a participant returns 403
- Brand cannot submit to a campaign (returns 403)

**Dependencies:** Day 4 invitations must be complete (participant check depends on `CampaignParticipant` rows existing).

---

### Day 6 — Evidence File Uploads

**Objective:** Influencers can attach evidence files to a submission; brands can retrieve them securely.

**Time budget:** 5–6 hours

#### Tasks

| Task | Est. time |
|---|---|
| Install Multer and `@nestjs/platform-express` types; configure upload directory from `UPLOAD_PATH` env var | 20 min |
| Generate `EvidenceModule` | 10 min |
| Configure Multer: allowlist MIME types (`image/png`, `image/jpeg`, `application/pdf`); 10 MB max; store file as `{uuid}.{ext}` | 40 min |
| Implement `EvidenceService`: `upload` (validates submission ownership, validates file count per submission ≤ 5, writes `EvidenceFile` row with `storagePath` excluded from return), `getFile` (authorization check, stream file from disk) | 75 min |
| Implement `EvidenceController`: `POST /submissions/:id/evidence` (influencer, multipart); `GET /evidence/:id/file` (brand or submitter) | 40 min |
| Ensure `storagePath` is stripped from all serialized responses (`@Exclude()` decorator) | 15 min |
| Create uploads directory; add it to `.gitignore` (the directory itself, not the `.gitkeep`) | 10 min |
| Write unit tests: wrong MIME type returns 400; file over 10 MB returns 413; non-submitter upload returns 403 | 40 min |
| Integration test: upload a PNG; call `GET /evidence/:id/file`; confirm file streams back with correct Content-Type | 30 min |

**Deliverables:**
- Influencer uploads a PNG screenshot attached to a submission; receives file ID
- Brand calls `GET /evidence/:id/file`; receives the file
- `storagePath` does not appear in any API response
- Files named as UUIDs on disk

**Tests required:**
- Upload a `.exe` file; expect 400 (MIME validation)
- Upload a file over 10 MB; expect 413
- Call `GET /evidence/:id/file` as a different user (not brand owner, not submitter); expect 403
- Confirm filename on disk is a UUID, not the original filename

**Risk:** Multer file size enforcement on Windows sometimes requires explicit `limits` configuration. Test a 15 MB file explicitly on Day 6.

---

### Day 7 — Influencer Dashboard and Submission UI

**Objective:** The influencer has a working dashboard and can submit evidence through the browser.

**Time budget:** 5–6 hours

#### Tasks

| Task | Est. time |
|---|---|
| Build influencer dashboard (`/dashboard/influencer`): list of invited/active campaigns with status badges | 40 min |
| Build influencer campaign detail page (`/campaigns/[id]`, influencer view): show brief, targets, submission history | 35 min |
| Build submission form: post URL fields (dynamic add), metric input fields (driven by campaign targets), notes textarea | 60 min |
| Wire file upload input to `POST /submissions/:id/evidence`; show upload progress and uploaded file list | 45 min |
| Show submission history: list of past submissions with version numbers, submitted-at timestamps, evidence file links | 35 min |
| Build brand evidence review view: for each submission, show declared metrics, notes, download link for each evidence file | 45 min |
| Handle loading and error states for all data fetches (skeleton loaders, error messages) | 30 min |

**Deliverables:**
- Influencer logs in; sees campaign in dashboard; opens campaign; fills form; uploads screenshot; submits
- Brand logs in; opens campaign; sees influencer's submission with declared metrics and downloadable file
- UI shows meaningful error message on network failure

**Tests required (manual):**
- Submit form with no post URL; confirm validation message appears
- Upload a file over 10 MB through the UI; confirm error message appears (not a silent failure)
- Submit, then submit again; confirm second submission shows as version 2
- Brand downloads evidence file; confirms it opens correctly

---

### Day 8 — Assessment Engine

**Objective:** The platform evaluates submitted metrics against campaign targets and writes results.

**Time budget:** 5–6 hours

#### Tasks

| Task | Est. time |
|---|---|
| Generate `AssessmentModule` | 10 min |
| Implement core comparison logic: for each `PerformanceTarget`, extract the matching metric from the latest `Submission.metrics` JSONB, apply the operator (GTE, LTE, EQ), write `AssessmentResult` row | 60 min |
| Implement flag logic: flag "Missing" if metric key not present in submission; flag "Late submission" if `submittedAt > campaign.endDate`; flag "No evidence" if `EvidenceFile` count = 0 | 45 min |
| Re-run behavior: delete existing `AssessmentResult` rows for the campaign before writing new ones (within a transaction) | 20 min |
| Implement `AssessmentController`: `POST /campaigns/:id/assess` (brand only), `GET /campaigns/:id/assessment` (brand or participant) | 30 min |
| Write unit tests for each operator and each flag condition | 60 min |
| Integration test: set up campaign with two targets; create a submission that meets one and misses one; run assessment; verify results | 40 min |

**Deliverables:**
- `POST /campaigns/:id/assess` returns assessment results with Met / Partially Met / Not Met / Missing per target
- Flags are written correctly for missing metrics and late submissions
- Re-running assessment after a new submission replaces old results

**Tests required:**
- Target: `REACH >= 50000`; submitted value: `52000` → `MET`
- Target: `ENGAGEMENT_RATE >= 3.5`; submitted value: `2.1` → `NOT_MET`
- Target: `REACH >= 50000`; metric not in submission → `MISSING` with flag
- Submission has no evidence files → flag written
- Submission after `campaign.endDate` → flag written

**Dependencies:** Day 5 submissions and Day 3 campaign targets must be complete.

---

### Day 9 — Assessment UI and Report Generation

**Objective:** Brand sees assessment results in the UI; the platform generates a canonical report document.

**Time budget:** 5–6 hours

#### Backend tasks

| Task | Est. time |
|---|---|
| Generate `ReportsModule` | 10 min |
| Implement `ReportsService.generateReport`: load campaign with targets, all submissions with evidence, all assessment results; assemble canonical report object with deterministic key ordering (use a sort function on object keys before JSON.stringify) | 75 min |
| Define the canonical report JSON structure (see structure below) | 20 min |
| Implement `POST /reports/finalize/:campaignId`: verify campaign is UNDER_REVIEW or ACTIVE; run assessment if not yet run; generate report; store in `reports.report_json`; compute SHA-256 hash of canonical JSON string; store in `reports.report_hash`; set `finalized_at`; transition campaign to FINALIZED | 60 min |
| Implement `GET /reports/:id` (brand or participant) | 15 min |
| Implement `GET /reports/:id/download` returning the raw JSON | 10 min |

#### Frontend tasks

| Task | Est. time |
|---|---|
| Build assessment view on brand campaign detail page: table of targets with Met/Not Met badges and flags | 40 min |
| Build "Finalize Campaign" button (visible when campaign is ACTIVE or UNDER_REVIEW and assessment has been run) | 20 min |
| Build report page (`/reports/[id]`): human-readable view of all report sections | 45 min |

**Deliverables:**
- Brand triggers finalization; a report ID is returned
- Report JSON is stored in the database with a correct SHA-256 hash
- `/reports/:id` renders all campaign data, submission data, assessment results, and flags

**Canonical report JSON structure:**
```json
{
  "reportVersion": "1.0",
  "generatedAt": "<ISO 8601 timestamp>",
  "campaign": {
    "id": "<uuid>",
    "name": "...",
    "platform": "INSTAGRAM",
    "startDate": "...",
    "endDate": "...",
    "budget": "150000.00",
    "currency": "NGN"
  },
  "brand": {
    "id": "<uuid>",
    "name": "..."
  },
  "targets": [
    { "metricName": "REACH", "operator": "GTE", "targetValue": "50000" }
  ],
  "submissions": [
    {
      "id": "<uuid>",
      "version": 1,
      "submittedAt": "...",
      "postUrls": ["..."],
      "metrics": { "reach": 52000 },
      "evidenceFileCount": 1
    }
  ],
  "assessmentResults": [
    {
      "metricName": "REACH",
      "targetValue": "50000",
      "operator": "GTE",
      "submittedValue": "52000",
      "result": "MET",
      "flag": null
    }
  ],
  "integrityNote": "This hash proves the content of this report has not been modified since it was recorded. It does not verify that any metric reflects genuine human engagement."
}
```

**Tests required:**
- Serialize the same report object twice; confirm identical JSON strings (deterministic ordering)
- SHA-256 hash of that string matches `reports.report_hash`
- Modifying one character in the JSON produces a different hash

---

### Day 10 — Smart Contract and Blockchain Recording

**Objective:** `ReportRegistry.sol` is deployed to Sepolia; finalizing a report writes the hash on-chain.

**Time budget:** 6 hours

#### Contract tasks

| Task | Est. time |
|---|---|
| Write `ReportRegistry.sol`: `Ownable`, `record(string campaignId, bytes32 reportHash)` stores hash + block.timestamp, emits `HashRecorded` event; `getRecord(string campaignId)` returns stored struct | 45 min |
| Write Hardhat unit tests for `record` (happy path, duplicate campaign ID revert) and `getRecord` (returns zero struct for unknown ID) | 45 min |
| Run tests on local Hardhat network; confirm passing | 15 min |
| Write deployment script `scripts/deploy.ts`; deploy to Sepolia; record contract address in `.env` | 30 min |
| Verify contract on Sepolia Etherscan (optional for MVP, but good practice) | 20 min |

#### Backend tasks

| Task | Est. time |
|---|---|
| Install `ethers` v6 in `apps/backend` | 5 min |
| Generate `BlockchainModule` | 10 min |
| Implement `BlockchainService`: load provider from `SEPOLIA_RPC_URL`, load wallet from `DEPLOYER_PRIVATE_KEY`, load contract ABI; implement `recordHash(campaignId, reportHash)` with 45-second timeout; implement `getRecord(campaignId)` (read-only) | 75 min |
| Retry mechanism: `@Cron('*/5 * * * *')` job in `BlockchainModule` queries for `Report` rows with `chainStatus = PENDING` and `retryCount < 12`; retries `recordHash`; on success updates to `CONFIRMED` and creates `BlockchainRecord` row; at retry 12 sets to `FAILED` | 60 min |
| Wire `ReportsService.finalizeReport` to call `BlockchainService.recordHash` after storing the report; handle timeout gracefully (set `PENDING`, do not throw to client) | 30 min |

#### Frontend tasks

| Task | Est. time |
|---|---|
| Update report page: show chain status badge (Not Submitted / Pending / Confirmed / Failed); show Sepolia txHash as a link to Sepolia Etherscan when confirmed | 25 min |
| Show plain-language integrity note on the report page (copy from canonical JSON `integrityNote` field) | 10 min |

**Deliverables:**
- `ReportRegistry.sol` deployed to Sepolia; address recorded in env
- Finalizing a report triggers a Sepolia transaction; `txHash` stored in `blockchain_records`
- Report page shows "Confirmed" badge with Etherscan link
- If Sepolia is unreachable, report is still finalized with status "Pending"; app does not crash

**Tests required:**
- Hardhat unit tests: all passing
- Simulate Sepolia timeout (temporarily set a bad RPC URL): report finalizes; `chainStatus = PENDING`; app returns 201
- Restore RPC URL: cron job picks up pending report and retries; `chainStatus → CONFIRMED`
- `getRecord` with an unknown campaign ID returns a zero struct without throwing

**Risk:** Sepolia testnet congestion. Get Sepolia ETH from a faucet (e.g. https://sepoliafaucet.com or https://faucet.quicknode.com/ethereum/sepolia) on Day 9 so funds are ready. Keep 0.1 Sepolia ETH in the wallet — more than sufficient for MVP.

---

### Day 11 — Verification Service and Public Verification Page

**Objective:** Anyone can submit a report JSON and learn whether it matches the on-chain record.

**Time budget:** 5–6 hours

#### Backend tasks

| Task | Est. time |
|---|---|
| Generate `VerificationModule` | 10 min |
| Implement `VerificationService.check(reportJsonString)`: parse JSON; extract `campaign.id`; compute SHA-256; call `BlockchainService.getRecord(campaignId)`; compare hashes; write `VerificationLog` row; return result | 60 min |
| Handle parse failure: return `PARSE_ERROR` result; write log | 15 min |
| Handle Sepolia unreachable: return `NOT_FOUND` with a note that the chain is unavailable | 10 min |
| Implement `VerificationController`: `POST /verification/check` (public, no auth guard); apply throttle (20 req/min per IP) | 25 min |
| Write unit tests for each result branch: VERIFIED, ALTERED, NOT_FOUND, PARSE_ERROR | 40 min |

#### Frontend tasks

| Task | Est. time |
|---|---|
| Build `/verify` page: textarea to paste JSON + file upload input; submit button | 30 min |
| Display result with appropriate visual treatment: green checkmark (VERIFIED), red X (ALTERED), yellow warning (NOT_FOUND), grey (PARSE_ERROR) | 30 min |
| Display plain-language explanation beneath each result (what the hash proves; what it does not prove) | 20 min |
| Make the page fully public (no auth required); accessible from the main navigation | 15 min |

**Deliverables:**
- `POST /verification/check` returns `VERIFIED` for the original report JSON
- Returns `ALTERED` for the same JSON with any character modified
- Returns `NOT_FOUND` for a JSON with an unknown campaign ID
- Returns `PARSE_ERROR` for malformed JSON
- Public page demonstrates all three meaningful states

**Tests required:**
- Take the finalized report JSON from Day 9; submit to `/verify`; expect `VERIFIED`
- Modify one digit in `reach` value; resubmit; expect `ALTERED`
- Submit a valid JSON object with a fake campaign ID; expect `NOT_FOUND`
- Submit `{ broken json`; expect `PARSE_ERROR`

---

### Day 12 — Access Control Audit and End-to-End Test

**Objective:** Every authorization boundary is verified; the full 12-step demo workflow runs without error.

**Time budget:** 5–6 hours

#### Access control audit

Work through each API endpoint and confirm that cross-user access returns the correct response (404 for resource existence concealment, 403 where role rejection is explicit):

| Scenario | Expected |
|---|---|
| Brand A reads Brand B's campaign | 404 |
| Influencer reads a campaign they were not invited to | 404 |
| Influencer creates a campaign | 403 |
| Brand uploads evidence to a submission | 403 |
| Influencer reads another influencer's submission on the same campaign | 403 |
| Unauthenticated request to any guarded route | 401 |
| Brand A finalizes Brand B's campaign | 404 |
| Duplicate invitation to same email+campaign | 409 |
| Accepting an already-accepted invitation token | 409 |
| Accepting an expired invitation token | 410 |

**Fix any failures found during this audit before proceeding.**

#### End-to-end test (run twice from a clean database)

Execute the full 12-step workflow from the prompt:

1. Register brand account
2. Create campaign with 2 targets (e.g. REACH ≥ 50,000 and ENGAGEMENT_RATE ≥ 3.0)
3. Register influencer account
4. Brand invites influencer; influencer accepts invitation
5. Influencer submits a post URL
6. Influencer submits metric values and uploads a screenshot
7. Brand triggers assessment; reviews results
8. Brand finalizes campaign; report is generated with hash
9. Wait for Sepolia confirmation (or confirm Pending → Confirmed via cron)
10. Report page shows Confirmed badge with Etherscan link
11. Download report JSON; submit to `/verify`; confirm VERIFIED
12. Brand views final dashboard and report

**Record the timestamp of each step. Total run time should be under 10 minutes (excluding Sepolia confirmation time).**

#### Remaining UI polish

| Task | Est. time |
|---|---|
| Global error boundary in Next.js root layout | 20 min |
| NestJS global exception filter: standard error response shape `{ statusCode, message, error }` | 20 min |
| Empty state messages: no campaigns, no submissions, no evidence | 20 min |
| Navigation bar with role-aware links and logout button | 25 min |
| Responsive layout check on 1280px and 768px viewport widths | 20 min |

**Deliverables:**
- All access control scenarios above return the expected HTTP status
- Full workflow runs twice consecutively without error or crash
- UI shows meaningful messages in empty and error states

---

### Day 13 — Documentation and README

**Objective:** Anyone who clones the repository can run the project without asking you a question.

**Time budget:** 4–5 hours

#### Tasks

| Task | Est. time |
|---|---|
| Write `README.md`: project overview, prerequisites, environment setup, database setup commands, development server commands, test commands, demo walkthrough | 90 min |
| Document `.env.example` with a comment explaining every variable | 20 min |
| Document the smart contract: add NatSpec comments to `ReportRegistry.sol` | 20 min |
| Document the canonical report JSON structure in `README.md` or a separate `docs/report-format.md` | 25 min |
| Document the verification workflow: how to verify a report without using the platform (manual hash check steps) | 20 min |
| Write a brief integrity disclaimer section in `README.md` mirroring the product spec: what the hash proves; what it does not | 15 min |
| Confirm all env vars in `.env.example` have entries that match what the code actually uses | 10 min |

**Deliverables:**
- `README.md` is complete; a fresh clone can reach a running app by following it
- All Prisma migrations are committed
- No secrets in any committed file
- `.env` is not in the repository; `.env.example` is

---

### Day 14 — Demo Preparation and Final Check

**Objective:** A clean, rehearsed, stable demonstration ready to run.

**Time budget:** 4–5 hours

#### Tasks

| Task | Est. time |
|---|---|
| Reset the database to a clean state (`prisma migrate reset`) | 10 min |
| Run the full end-to-end workflow one more time from scratch; time it | 30 min |
| Confirm the Sepolia wallet has enough ETH for at least 5 more transactions (re-fund if needed) | 10 min |
| Test the blockchain failure path: temporarily break the RPC URL; confirm the app does not crash and shows "Pending" | 20 min |
| Restore the RPC URL; confirm the cron job retries and transitions to Confirmed | 15 min |
| Test the verification page: Verified, Altered, and Not Found results | 15 min |
| Fix any last-minute bugs found (time-boxed to 60 minutes; defer anything requiring more) | 60 min |
| Prepare demo script: a written step-by-step walkthrough with the expected result at each step | 30 min |
| Prepare a local backup of the finalized report JSON in case the app has an issue during the demo | 10 min |
| Run the demo script one full time as a rehearsal | 30 min |

**Deliverables:**
- Clean database with one complete campaign run already seeded (or a known fast path to create one)
- Written demo script with expected outcomes at each step
- Backup report JSON available for the verification page demo
- Application running on `localhost:3000` (frontend) and `localhost:3001` (backend)

---

## Summary Table

| Day | Focus area | Critical output |
|---|---|---|
| 1 | Environment and database | Running monorepo; all tables migrated |
| 2 | Authentication | Register, login, JWT cookies, role guards |
| 3 | Campaign backend | Campaign CRUD, targets, status machine |
| 4 | Campaign UI + invitations | Brand creates campaign in UI; influencer accepts invitation |
| 5 | Submissions backend | Influencer submits post URLs and metrics |
| 6 | Evidence file uploads | File upload and authenticated retrieval |
| 7 | Influencer and brand UI | Full submission workflow in the browser |
| 8 | Assessment engine | Met / Not Met / Missing results with flags |
| 9 | Report generation | Canonical JSON report with SHA-256 hash |
| 10 | Smart contract + blockchain | Hash recorded on Sepolia; retry on failure |
| 11 | Verification service | VERIFIED / ALTERED / NOT_FOUND on public page |
| 12 | End-to-end test + access control | Full 12-step workflow runs twice cleanly |
| 13 | Documentation | README complete; project cloneable |
| 14 | Demo prep + rehearsal | Clean run; backup JSON; demo script |

---

## Daily Checklist

Before ending each day's work session:

- [ ] All new code committed and pushed to GitHub
- [ ] Dev servers still start cleanly after the day's changes
- [ ] Any new migration committed alongside the schema change
- [ ] No secrets in committed files (`git diff --cached` check)
- [ ] Any known bugs or deferred items noted in a `NOTES.md` file at the repo root

---

*Feature implementation is complete at end of Day 12. Days 13–14 are non-negotiable for documentation and rehearsal — they are not overflow days for unfinished features.*
