# PersonasCreator — Database Design

**Version:** 0.1  
**Status:** Working document  
**Engine:** PostgreSQL  
**ORM:** Prisma  

---

## 1. Design Principles

**UUIDs everywhere.** All primary keys use UUID v4. Sequential integer IDs expose record counts and make enumeration attacks trivial.

**Soft privacy boundaries.** The database does not enforce row-level security (Postgres RLS) in the MVP — that overhead is not justified at this scale. Access control is enforced in the NestJS service layer. The schema is designed so every query that returns sensitive data can be easily scoped to a `userId` or `ownerId` without full-table scans.

**Immutable submissions.** A `Submission` row is never updated after creation. A re-submission creates a new row with an incremented `version` number. This preserves the full history of what was claimed and when.

**Evidence paths are opaque.** `EvidenceFile.storagePath` holds the server-side filesystem path. It is never included in any API response. Clients request files through an authenticated endpoint using the file `id` only.

**On-chain data is minimal.** The `BlockchainRecord` table stores only the campaign UUID, the SHA-256 hash, and the transaction details. No metric values, no user names, no file paths are referenced.

**Canonical JSON for hashing.** The `Report.reportJson` column stores the full report document. When generating the hash, the backend serializes this document with deterministic key ordering. The hash is stored separately in `Report.reportHash` so it can be compared without re-serializing.

---

## 2. Entity Relationship Summary

```
User ──────────────────────────────────────┐
 │                                         │
 ├─ owns ──► Campaign ◄── invited ── CampaignParticipant ◄── User
 │               │
 │               ├─► PerformanceTarget
 │               ├─► Invitation
 │               ├─► Submission ◄── (submitted by) User
 │               │       └─► EvidenceFile
 │               ├─► AssessmentResult ◄── PerformanceTarget, Submission
 │               ├─► Report
 │               │       └─► BlockchainRecord
 │               └─► VerificationLog
 │
 └─ has ──► BrandProfile | InfluencerProfile
```

---

## 3. Tables

---

### 3.1 `users`

The base identity record for every account. Role determines which profile table is populated and which dashboard is shown.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `email` | `VARCHAR(320)` | UNIQUE, NOT NULL | Lowercased before storage |
| `password_hash` | `VARCHAR(255)` | NOT NULL | bcrypt, cost 12 |
| `role` | `user_role` (enum) | NOT NULL | `BRAND` \| `INFLUENCER` |
| `name` | `VARCHAR(255)` | NOT NULL | Display name |
| `is_active` | `BOOLEAN` | NOT NULL, default `true` | Soft disable without delete |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | Updated by trigger |

**Enum:** `user_role = BRAND | INFLUENCER`

**Indexes:** `users_email_idx` UNIQUE on `email`.

**Notes:**
- `password_hash` is never returned in any API response.
- `updated_at` is maintained by a `BEFORE UPDATE` trigger, not application code.

---

### 3.2 `brand_profiles`

Extended data for `BRAND` accounts. One-to-one with `users`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `user_id` | `UUID` | FK → `users.id`, UNIQUE, NOT NULL | One profile per user |
| `company_name` | `VARCHAR(255)` | NOT NULL | |
| `industry` | `VARCHAR(100)` | NULL | e.g. "FMCG", "E-commerce" |
| `website` | `VARCHAR(500)` | NULL | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Foreign keys:** `user_id` → `users.id` ON DELETE CASCADE.

---

### 3.3 `influencer_profiles`

Extended data for `INFLUENCER` accounts. One-to-one with `users`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `user_id` | `UUID` | FK → `users.id`, UNIQUE, NOT NULL | |
| `bio` | `TEXT` | NULL | |
| `primary_platform` | `VARCHAR(50)` | NULL | e.g. "instagram", "tiktok" |
| `handle` | `VARCHAR(255)` | NULL | Social handle on primary platform |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Foreign keys:** `user_id` → `users.id` ON DELETE CASCADE.

---

### 3.4 `campaigns`

The central record. Created by a brand; all other domain records hang off this.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `owner_id` | `UUID` | FK → `users.id`, NOT NULL | Must be a BRAND user |
| `name` | `VARCHAR(255)` | NOT NULL | |
| `description` | `TEXT` | NULL | |
| `platform` | `campaign_platform` (enum) | NOT NULL | |
| `start_date` | `DATE` | NOT NULL | |
| `end_date` | `DATE` | NOT NULL | |
| `budget` | `NUMERIC(14,2)` | NOT NULL, CHECK > 0 | Stored in NGN for MVP |
| `currency` | `VARCHAR(3)` | NOT NULL, default `'NGN'` | ISO 4217 |
| `status` | `campaign_status` (enum) | NOT NULL, default `'DRAFT'` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Enums:**
- `campaign_platform = INSTAGRAM | TIKTOK | YOUTUBE | TWITTER | OTHER`
- `campaign_status = DRAFT | ACTIVE | UNDER_REVIEW | FINALIZED`

**Foreign keys:** `owner_id` → `users.id` ON DELETE RESTRICT (prevent user deletion while campaigns exist).

**Indexes:**
- `campaigns_owner_id_idx` on `owner_id` — the most common query filter.
- `campaigns_status_idx` on `status`.

**Constraints:**
- `CHECK (end_date > start_date)` — enforced at DB level.
- `CHECK (budget > 0)`

**Status transitions (enforced in service layer, not DB):**
```
DRAFT → ACTIVE → UNDER_REVIEW → FINALIZED
```
Backwards transitions are not permitted. FINALIZED is terminal.

---

### 3.5 `performance_targets`

Defines what success looks like for a campaign. One campaign has one or more targets.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `UUID` | FK → `campaigns.id`, NOT NULL | |
| `metric_name` | `target_metric` (enum) | NOT NULL | |
| `operator` | `target_operator` (enum) | NOT NULL | |
| `target_value` | `NUMERIC(14,4)` | NOT NULL, CHECK >= 0 | Decimal for rates (e.g. 3.5%) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Enums:**
- `target_metric = REACH | IMPRESSIONS | ENGAGEMENT_RATE | CLICKS | VIEWS | LIKES | COMMENTS`
- `target_operator = GTE | LTE | EQ`

**Foreign keys:** `campaign_id` → `campaigns.id` ON DELETE CASCADE.

**Constraints:**
- UNIQUE on `(campaign_id, metric_name)` — one target per metric per campaign.

---

### 3.6 `invitations`

Tracks invitations sent from a brand to an influencer's email address.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `UUID` | FK → `campaigns.id`, NOT NULL | |
| `invited_email` | `VARCHAR(320)` | NOT NULL | Lowercased |
| `token` | `VARCHAR(128)` | UNIQUE, NOT NULL | 32 random bytes, hex encoded |
| `status` | `invitation_status` (enum) | NOT NULL, default `'PENDING'` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | Computed: `created_at + 7 days` |
| `accepted_at` | `TIMESTAMPTZ` | NULL | Set when status → ACCEPTED |

**Enum:** `invitation_status = PENDING | ACCEPTED | EXPIRED`

**Foreign keys:** `campaign_id` → `campaigns.id` ON DELETE CASCADE.

**Indexes:**
- `invitations_token_idx` UNIQUE on `token` — lookup by token is the critical path.
- `invitations_email_campaign_idx` on `(invited_email, campaign_id)` — prevents duplicate invitations.

**Constraints:**
- UNIQUE on `(campaign_id, invited_email)` — one active invitation per email per campaign.

---

### 3.7 `campaign_participants`

Join table: records which influencer has accepted an invitation to a campaign. This is what access control checks against — not the invitation itself.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `UUID` | FK → `campaigns.id`, NOT NULL | |
| `user_id` | `UUID` | FK → `users.id`, NOT NULL | Must be an INFLUENCER user |
| `invitation_id` | `UUID` | FK → `invitations.id`, NOT NULL | Traceability |
| `joined_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Foreign keys:**
- `campaign_id` → `campaigns.id` ON DELETE CASCADE
- `user_id` → `users.id` ON DELETE RESTRICT
- `invitation_id` → `invitations.id` ON DELETE RESTRICT

**Constraints:**
- UNIQUE on `(campaign_id, user_id)` — one participation record per influencer per campaign.

**Indexes:** `participants_campaign_id_idx` on `campaign_id`.

---

### 3.8 `submissions`

A submission is an influencer's claim of performance for a campaign. Immutable after creation; re-submissions increment `version`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `UUID` | FK → `campaigns.id`, NOT NULL | |
| `submitter_id` | `UUID` | FK → `users.id`, NOT NULL | |
| `post_urls` | `TEXT[]` | NOT NULL | Postgres array; at least one URL required |
| `metrics` | `JSONB` | NOT NULL | `{ "reach": 52000, "engagement_rate": 3.4 }` |
| `version` | `INTEGER` | NOT NULL, default `1`, CHECK > 0 | |
| `notes` | `TEXT` | NULL | Optional context from influencer |
| `submitted_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Foreign keys:**
- `campaign_id` → `campaigns.id` ON DELETE RESTRICT
- `submitter_id` → `users.id` ON DELETE RESTRICT

**Indexes:**
- `submissions_campaign_id_idx` on `campaign_id`
- `submissions_submitter_id_idx` on `submitter_id`
- `submissions_campaign_submitter_idx` on `(campaign_id, submitter_id)` — used to find the latest version.

**Constraints:**
- UNIQUE on `(campaign_id, submitter_id, version)`.

**Why JSONB for metrics?**  
The metric names are defined by `performance_targets`, not by a fixed schema. JSONB allows the influencer to submit values for any metric without schema changes. Assessment queries read from this column and compare against `performance_targets.target_value`. GIN indexing on `metrics` is available if query performance becomes a concern post-MVP.

**Immutability:** Enforced in the service layer. The DB imposes no UPDATE restriction, but the service returns a 403 on any attempt to modify an existing submission. A re-submit creates a new row.

---

### 3.9 `evidence_files`

Metadata for uploaded evidence files. The file content lives on disk; this table stores only the reference.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | Also used as the filename on disk |
| `submission_id` | `UUID` | FK → `submissions.id`, NOT NULL | |
| `original_name` | `VARCHAR(255)` | NOT NULL | Original filename from upload |
| `storage_path` | `TEXT` | NOT NULL | Absolute server path; never in API response |
| `mime_type` | `VARCHAR(100)` | NOT NULL | Allowlist: image/png, image/jpeg, application/pdf |
| `size_bytes` | `INTEGER` | NOT NULL, CHECK > 0, CHECK <= 10485760 | 10 MB limit enforced at DB and service layer |
| `uploaded_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Foreign keys:** `submission_id` → `submissions.id` ON DELETE CASCADE.

**Indexes:** `evidence_submission_id_idx` on `submission_id`.

**Security notes:**
- `storage_path` is excluded from all API serialization in NestJS (`@Exclude()` on the entity class).
- Files are named `{id}.{ext}` on disk — the UUID prevents path traversal and name collisions.
- `mime_type` is validated by both Multer and a service-layer check; the stored value is what the server confirmed, not what the client sent.

---

### 3.10 `assessment_results`

One row per performance target per assessment run. Re-running assessment for a campaign deletes previous results for that campaign and replaces them.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `UUID` | FK → `campaigns.id`, NOT NULL | |
| `submission_id` | `UUID` | FK → `submissions.id`, NOT NULL | The specific submission assessed |
| `target_id` | `UUID` | FK → `performance_targets.id`, NOT NULL | |
| `result` | `assessment_result` (enum) | NOT NULL | |
| `submitted_value` | `NUMERIC(14,4)` | NULL | The extracted metric value; NULL if not submitted |
| `flag` | `TEXT` | NULL | Human-readable flag reason if applicable |
| `assessed_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Enum:** `assessment_result = MET | PARTIALLY_MET | NOT_MET | MISSING`

`MISSING` is used when the influencer submitted no value for a required metric.

**Foreign keys:**
- `campaign_id` → `campaigns.id` ON DELETE CASCADE
- `submission_id` → `submissions.id` ON DELETE RESTRICT
- `target_id` → `performance_targets.id` ON DELETE RESTRICT

**Indexes:** `assessment_campaign_id_idx` on `campaign_id`.

**Flag examples:**
- `"No evidence file uploaded for this submission"`
- `"Submission received after campaign end date"`
- `"Metric not provided in submission"`

---

### 3.11 `reports`

One finalized report per campaign. The JSON column holds the complete canonical document that is hashed.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `UUID` | FK → `campaigns.id`, UNIQUE, NOT NULL | One report per campaign |
| `report_json` | `JSONB` | NOT NULL | Full canonical report document |
| `report_hash` | `VARCHAR(64)` | NULL | SHA-256 hex string; 64 chars |
| `finalized_at` | `TIMESTAMPTZ` | NULL | Set when hash is computed |
| `chain_status` | `chain_status` (enum) | NOT NULL, default `'NOT_SUBMITTED'` | |
| `retry_count` | `INTEGER` | NOT NULL, default `0` | Blockchain submission retries |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Enum:** `chain_status = NOT_SUBMITTED | PENDING | CONFIRMED | FAILED`

**Foreign keys:** `campaign_id` → `campaigns.id` ON DELETE RESTRICT.

**Notes:**
- `report_hash` is computed by the backend from the canonical serialization of `report_json`. The column allows the hash to be verified offline without re-serializing.
- Once `chain_status = CONFIRMED`, this row is effectively immutable. The service layer rejects any update attempt.

---

### 3.12 `blockchain_records`

Stores the on-chain transaction details after a report hash is successfully recorded on Sepolia.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `report_id` | `UUID` | FK → `reports.id`, UNIQUE, NOT NULL | One blockchain record per report |
| `campaign_id` | `UUID` | FK → `campaigns.id`, NOT NULL | Denormalized for verification queries |
| `report_hash` | `VARCHAR(64)` | NOT NULL | Same hash as `reports.report_hash` |
| `tx_hash` | `VARCHAR(66)` | NOT NULL | Sepolia transaction hash (0x + 64 hex) |
| `contract_address` | `VARCHAR(42)` | NOT NULL | Sepolia contract address at time of recording |
| `block_number` | `BIGINT` | NULL | Set after confirmation |
| `recorded_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Foreign keys:**
- `report_id` → `reports.id` ON DELETE RESTRICT
- `campaign_id` → `campaigns.id` ON DELETE RESTRICT

**Why denormalize `campaign_id` and `report_hash` here?**  
The verification workflow (`POST /verification/check`) needs to find a blockchain record given a campaign ID extracted from the submitted JSON — it should not require joining through `reports`. Denormalization avoids that join on the hot verification path.

**What is never stored here:** user names, email addresses, metric values, file paths, submission content. The on-chain data is `campaignId + reportHash`; this table mirrors only those identifiers plus the transaction receipt fields.

---

### 3.13 `verification_logs`

Records every public verification check. Used for audit trail and abuse detection.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `campaign_id` | `VARCHAR(36)` | NULL | Extracted from submitted JSON; NULL if parse fails |
| `submitted_hash` | `VARCHAR(64)` | NULL | Hash computed from submitted JSON |
| `result` | `verification_result` (enum) | NOT NULL | |
| `ip_address` | `INET` | NULL | For rate limiting and abuse detection |
| `checked_at` | `TIMESTAMPTZ` | NOT NULL, default `now()` | |

**Enum:** `verification_result = VERIFIED | ALTERED | NOT_FOUND | PARSE_ERROR`

**No foreign keys.** This table accepts verification attempts against any input, including invalid or unknown campaign IDs. A foreign key on `campaign_id` would reject legitimate "NOT_FOUND" checks.

**Retention:** Logs older than 90 days can be purged post-MVP. Not implemented in MVP.

---

## 4. Enum Summary

| Enum name | Values |
|---|---|
| `user_role` | `BRAND`, `INFLUENCER` |
| `campaign_platform` | `INSTAGRAM`, `TIKTOK`, `YOUTUBE`, `TWITTER`, `OTHER` |
| `campaign_status` | `DRAFT`, `ACTIVE`, `UNDER_REVIEW`, `FINALIZED` |
| `target_metric` | `REACH`, `IMPRESSIONS`, `ENGAGEMENT_RATE`, `CLICKS`, `VIEWS`, `LIKES`, `COMMENTS` |
| `target_operator` | `GTE`, `LTE`, `EQ` |
| `invitation_status` | `PENDING`, `ACCEPTED`, `EXPIRED` |
| `assessment_result` | `MET`, `PARTIALLY_MET`, `NOT_MET`, `MISSING` |
| `chain_status` | `NOT_SUBMITTED`, `PENDING`, `CONFIRMED`, `FAILED` |
| `verification_result` | `VERIFIED`, `ALTERED`, `NOT_FOUND`, `PARSE_ERROR` |

---

## 5. Relationship Map

| Table | Relates to | Cardinality | Via |
|---|---|---|---|
| `users` | `brand_profiles` | 1 : 0..1 | `brand_profiles.user_id` |
| `users` | `influencer_profiles` | 1 : 0..1 | `influencer_profiles.user_id` |
| `users` | `campaigns` | 1 : many | `campaigns.owner_id` |
| `users` | `submissions` | 1 : many | `submissions.submitter_id` |
| `users` | `campaign_participants` | 1 : many | `campaign_participants.user_id` |
| `campaigns` | `performance_targets` | 1 : many | `performance_targets.campaign_id` |
| `campaigns` | `invitations` | 1 : many | `invitations.campaign_id` |
| `campaigns` | `campaign_participants` | 1 : many | `campaign_participants.campaign_id` |
| `campaigns` | `submissions` | 1 : many | `submissions.campaign_id` |
| `campaigns` | `assessment_results` | 1 : many | `assessment_results.campaign_id` |
| `campaigns` | `reports` | 1 : 0..1 | `reports.campaign_id` |
| `submissions` | `evidence_files` | 1 : many | `evidence_files.submission_id` |
| `submissions` | `assessment_results` | 1 : many | `assessment_results.submission_id` |
| `performance_targets` | `assessment_results` | 1 : many | `assessment_results.target_id` |
| `invitations` | `campaign_participants` | 1 : 0..1 | `campaign_participants.invitation_id` |
| `reports` | `blockchain_records` | 1 : 0..1 | `blockchain_records.report_id` |

---

## 6. Prisma Schema

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Enums ────────────────────────────────────────────────────────────────────

enum UserRole {
  BRAND
  INFLUENCER
}

enum CampaignPlatform {
  INSTAGRAM
  TIKTOK
  YOUTUBE
  TWITTER
  OTHER
}

enum CampaignStatus {
  DRAFT
  ACTIVE
  UNDER_REVIEW
  FINALIZED
}

enum TargetMetric {
  REACH
  IMPRESSIONS
  ENGAGEMENT_RATE
  CLICKS
  VIEWS
  LIKES
  COMMENTS
}

enum TargetOperator {
  GTE
  LTE
  EQ
}

enum InvitationStatus {
  PENDING
  ACCEPTED
  EXPIRED
}

enum AssessmentResult {
  MET
  PARTIALLY_MET
  NOT_MET
  MISSING
}

enum ChainStatus {
  NOT_SUBMITTED
  PENDING
  CONFIRMED
  FAILED
}

enum VerificationResult {
  VERIFIED
  ALTERED
  NOT_FOUND
  PARSE_ERROR
}

// ─── Users and Profiles ───────────────────────────────────────────────────────

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String   @map("password_hash")
  role         UserRole
  name         String
  isActive     Boolean  @default(true) @map("is_active")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  brandProfile      BrandProfile?
  influencerProfile InfluencerProfile?
  ownedCampaigns    Campaign[]           @relation("CampaignOwner")
  submissions       Submission[]
  participations    CampaignParticipant[]

  @@map("users")
}

model BrandProfile {
  id          String   @id @default(uuid())
  userId      String   @unique @map("user_id")
  companyName String   @map("company_name")
  industry    String?
  website     String?
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("brand_profiles")
}

model InfluencerProfile {
  id              String   @id @default(uuid())
  userId          String   @unique @map("user_id")
  bio             String?
  primaryPlatform String?  @map("primary_platform")
  handle          String?
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("influencer_profiles")
}

// ─── Campaigns ────────────────────────────────────────────────────────────────

model Campaign {
  id          String           @id @default(uuid())
  ownerId     String           @map("owner_id")
  name        String
  description String?
  platform    CampaignPlatform
  startDate   DateTime         @map("start_date") @db.Date
  endDate     DateTime         @map("end_date") @db.Date
  budget      Decimal          @db.Decimal(14, 2)
  currency    String           @default("NGN")
  status      CampaignStatus   @default(DRAFT)
  createdAt   DateTime         @default(now()) @map("created_at")
  updatedAt   DateTime         @updatedAt @map("updated_at")

  owner              User                  @relation("CampaignOwner", fields: [ownerId], references: [id], onDelete: Restrict)
  targets            PerformanceTarget[]
  invitations        Invitation[]
  participants       CampaignParticipant[]
  submissions        Submission[]
  assessmentResults  AssessmentResult[]
  report             Report?
  blockchainRecords  BlockchainRecord[]

  @@index([ownerId], name: "campaigns_owner_id_idx")
  @@index([status], name: "campaigns_status_idx")
  @@map("campaigns")
}

model PerformanceTarget {
  id          String         @id @default(uuid())
  campaignId  String         @map("campaign_id")
  metricName  TargetMetric   @map("metric_name")
  operator    TargetOperator
  targetValue Decimal        @map("target_value") @db.Decimal(14, 4)
  createdAt   DateTime       @default(now()) @map("created_at")

  campaign          Campaign           @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  assessmentResults AssessmentResult[]

  @@unique([campaignId, metricName], name: "unique_target_per_metric")
  @@map("performance_targets")
}

// ─── Invitations and Participants ─────────────────────────────────────────────

model Invitation {
  id           String           @id @default(uuid())
  campaignId   String           @map("campaign_id")
  invitedEmail String           @map("invited_email")
  token        String           @unique
  status       InvitationStatus @default(PENDING)
  createdAt    DateTime         @default(now()) @map("created_at")
  expiresAt    DateTime         @map("expires_at")
  acceptedAt   DateTime?        @map("accepted_at")

  campaign    Campaign             @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  participant CampaignParticipant?

  @@unique([campaignId, invitedEmail], name: "unique_invitation_per_campaign")
  @@index([token], name: "invitations_token_idx")
  @@map("invitations")
}

model CampaignParticipant {
  id           String   @id @default(uuid())
  campaignId   String   @map("campaign_id")
  userId       String   @map("user_id")
  invitationId String   @unique @map("invitation_id")
  joinedAt     DateTime @default(now()) @map("joined_at")

  campaign   Campaign   @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  user       User       @relation(fields: [userId], references: [id], onDelete: Restrict)
  invitation Invitation @relation(fields: [invitationId], references: [id], onDelete: Restrict)

  @@unique([campaignId, userId], name: "unique_participant_per_campaign")
  @@index([campaignId], name: "participants_campaign_id_idx")
  @@map("campaign_participants")
}

// ─── Submissions and Evidence ─────────────────────────────────────────────────

model Submission {
  id          String   @id @default(uuid())
  campaignId  String   @map("campaign_id")
  submitterId String   @map("submitter_id")
  postUrls    String[] @map("post_urls")
  metrics     Json
  version     Int      @default(1)
  notes       String?
  submittedAt DateTime @default(now()) @map("submitted_at")

  campaign          Campaign           @relation(fields: [campaignId], references: [id], onDelete: Restrict)
  submitter         User               @relation(fields: [submitterId], references: [id], onDelete: Restrict)
  evidenceFiles     EvidenceFile[]
  assessmentResults AssessmentResult[]

  @@unique([campaignId, submitterId, version], name: "unique_submission_version")
  @@index([campaignId], name: "submissions_campaign_id_idx")
  @@index([submitterId], name: "submissions_submitter_id_idx")
  @@index([campaignId, submitterId], name: "submissions_campaign_submitter_idx")
  @@map("submissions")
}

model EvidenceFile {
  id           String   @id @default(uuid())
  submissionId String   @map("submission_id")
  originalName String   @map("original_name")
  storagePath  String   @map("storage_path")
  mimeType     String   @map("mime_type")
  sizeBytes    Int      @map("size_bytes")
  uploadedAt   DateTime @default(now()) @map("uploaded_at")

  submission Submission @relation(fields: [submissionId], references: [id], onDelete: Cascade)

  @@index([submissionId], name: "evidence_submission_id_idx")
  @@map("evidence_files")
}

// ─── Assessment ───────────────────────────────────────────────────────────────

model AssessmentResult {
  id             String           @id @default(uuid())
  campaignId     String           @map("campaign_id")
  submissionId   String           @map("submission_id")
  targetId       String           @map("target_id")
  result         AssessmentResult @map("result")
  submittedValue Decimal?         @map("submitted_value") @db.Decimal(14, 4)
  flag           String?
  assessedAt     DateTime         @default(now()) @map("assessed_at")

  campaign   Campaign          @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  submission Submission        @relation(fields: [submissionId], references: [id], onDelete: Restrict)
  target     PerformanceTarget @relation(fields: [targetId], references: [id], onDelete: Restrict)

  @@index([campaignId], name: "assessment_campaign_id_idx")
  @@map("assessment_results")
}

// ─── Reports and Blockchain ───────────────────────────────────────────────────

model Report {
  id          String      @id @default(uuid())
  campaignId  String      @unique @map("campaign_id")
  reportJson  Json        @map("report_json")
  reportHash  String?     @map("report_hash")
  finalizedAt DateTime?   @map("finalized_at")
  chainStatus ChainStatus @default(NOT_SUBMITTED) @map("chain_status")
  retryCount  Int         @default(0) @map("retry_count")
  createdAt   DateTime    @default(now()) @map("created_at")
  updatedAt   DateTime    @updatedAt @map("updated_at")

  campaign         Campaign          @relation(fields: [campaignId], references: [id], onDelete: Restrict)
  blockchainRecord BlockchainRecord?

  @@map("reports")
}

model BlockchainRecord {
  id              String   @id @default(uuid())
  reportId        String   @unique @map("report_id")
  campaignId      String   @map("campaign_id")
  reportHash      String   @map("report_hash")
  txHash          String   @map("tx_hash")
  contractAddress String   @map("contract_address")
  blockNumber     BigInt?  @map("block_number")
  recordedAt      DateTime @default(now()) @map("recorded_at")

  report   Report   @relation(fields: [reportId], references: [id], onDelete: Restrict)
  campaign Campaign @relation(fields: [campaignId], references: [id], onDelete: Restrict)

  @@map("blockchain_records")
}

// ─── Verification Log ─────────────────────────────────────────────────────────

model VerificationLog {
  id            String             @id @default(uuid())
  campaignId    String?            @map("campaign_id")
  submittedHash String?            @map("submitted_hash")
  result        VerificationResult
  ipAddress     String?            @map("ip_address")
  checkedAt     DateTime           @default(now()) @map("checked_at")

  @@map("verification_logs")
}
```

---

## 7. Notable Design Decisions

### Why JSONB for `submissions.metrics` rather than a typed column per metric?

The set of metrics an influencer submits must match the `performance_targets` defined per campaign. Those targets vary per campaign. A fixed column-per-metric schema would require a migration every time a new metric type is added, and would have many NULL columns on most rows. JSONB stores exactly what the influencer submitted and is queryable when needed.

### Why is `AssessmentResult` re-creatable rather than append-only?

The brand can re-trigger assessment (e.g. after the influencer resubmits). Deleting and replacing results for a campaign is cleaner than accumulating stale results. The `assessed_at` timestamp records when each result was produced.

### Why does `BlockchainRecord` denormalize `campaign_id` and `report_hash`?

The public verification endpoint receives a JSON document and needs to find whether a matching record exists on-chain, then compare hashes. That lookup key is `campaign_id` (extracted from the submitted JSON). Requiring a join through `reports` for every public verification request adds unnecessary coupling. The denormalization makes the query a direct lookup.

### Why no foreign key on `verification_logs.campaign_id`?

Verification is a public, unauthenticated endpoint. It must handle requests for campaign IDs that do not exist in the database (the correct result is `NOT_FOUND`). A foreign key constraint would cause Postgres to reject the row insert when the campaign ID is unknown.

### Why `ON DELETE RESTRICT` on `campaigns.owner_id`?

Deleting a user who owns campaigns would orphan all campaign, submission, and report data. RESTRICT forces an explicit decision: either delete the campaigns first or archive the user with `is_active = false`. For the MVP, user deletion is not supported; this constraint enforces that.

---

*Database design is complete. The next step is the Prisma migration and seed script.*
