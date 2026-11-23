# PersonasCreator

An independent advertising delivery and influencer metrics verification platform.

Brands define campaign deliverables and performance targets. Influencers submit evidence of what they delivered. The platform assesses results and produces a finalized report whose SHA-256 hash is recorded on Ethereum Sepolia, creating a tamper-evident audit trail.

> **Important:** The cryptographic hash proves the report has not been modified since it was recorded. It does not prove that any metric reflects genuine human engagement, that submitted screenshots are authentic, or that any impression came from a real human. These are fundamentally different claims, and PersonasCreator makes only the first one.

---

## Project Status

> This README is updated as development progresses. Installation instructions will be complete by Day 13.

**Current phase:** Planning complete. Development begins Day 1.

See [`docs/PROGRESS.md`](docs/PROGRESS.md) for the current development status.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | NestJS 10, TypeScript, REST API |
| Database | PostgreSQL 16, Prisma ORM |
| Smart contract | Solidity ^0.8.20, Hardhat |
| Blockchain | Ethereum Sepolia testnet, Ethers.js v6 |

---

## Repository Structure

```
PersonasCreator/
├── apps/
│   ├── frontend/           # Next.js application
│   └── backend/            # NestJS application
│       └── prisma/         # Prisma schema and migrations
├── contracts/              # Hardhat project
│   ├── contracts/          # Solidity source
│   ├── scripts/            # Deployment scripts
│   └── test/               # Contract tests
├── docs/
│   ├── MASTER_PLAN.md      # Agreed scope, architecture, and schedule
│   ├── DECISIONS.md        # Technology and product decision log
│   └── PROGRESS.md         # Daily progress, issues, and next steps
├── spec.md                 # Product definition
├── architecture.md         # Technical architecture
├── database.md             # Database schema and Prisma design
├── plan.md                 # 14-day implementation plan
├── .env.example            # Required environment variables (no values)
└── README.md               # This file
```

---

## Prerequisites

The following must be installed before setup:

- Node.js 20.x or later
- npm 10.x or later
- Docker Desktop (for PostgreSQL via Docker Compose)
- Git

---

## Environment Variables

Copy `.env.example` to `.env` in the project root and fill in every value before starting the backend.

```bash
cp .env.example .env
```

| Variable | Used by | Description |
|---|---|---|
| `DATABASE_URL` | Backend | PostgreSQL connection string |
| `JWT_SECRET` | Backend | Secret for signing JWTs (minimum 32 random bytes, hex-encoded) |
| `FRONTEND_URL` | Backend | Frontend origin for CORS (e.g. `http://localhost:3000`) |
| `UPLOAD_PATH` | Backend | Server-side directory for evidence file storage |
| `SMTP_HOST` | Backend | SMTP server host (use Ethereal Email in development) |
| `SMTP_PORT` | Backend | SMTP server port |
| `SMTP_USER` | Backend | SMTP username |
| `SMTP_PASS` | Backend | SMTP password |
| `SEPOLIA_RPC_URL` | Backend | Sepolia RPC endpoint (Alchemy or Infura) |
| `DEPLOYER_PRIVATE_KEY` | Backend | Ethereum wallet private key for contract calls (no `0x` prefix) |
| `REPORT_REGISTRY_ADDRESS` | Backend | Deployed `ReportRegistry` contract address on Sepolia |
| `NEXT_PUBLIC_API_URL` | Frontend | Backend API base URL (visible in browser — no secrets here) |

> **Never commit `.env` to Git.** It is in `.gitignore`. Only `.env.example` is committed.

### Development email setup (Ethereal)

For local development, invitation emails go to a fake inbox rather than real addresses.

1. Go to https://ethereal.email and click "Create Ethereal Account".
2. Copy the generated `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` values into `.env`.
3. View sent emails at https://ethereal.email/messages.

---

## Installation

> Instructions will be finalized on Day 13. The steps below are the intended setup sequence.

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/PersonasCreator.git
cd PersonasCreator
```

### 2. Install dependencies

```bash
# Install backend dependencies
cd apps/backend
npm install

# Install frontend dependencies
cd ../frontend
npm install

# Install contract dependencies
cd ../../contracts
npm install
```

### 3. Start PostgreSQL

```bash
# From the project root
docker-compose up -d
```

### 4. Run database migrations

```bash
cd apps/backend
npx prisma migrate dev
```

### 5. Create the uploads directory

```bash
mkdir -p apps/backend/uploads/evidence
```

### 6. Start the development servers

```bash
# Backend (runs on http://localhost:3001)
cd apps/backend
npm run start:dev

# Frontend (runs on http://localhost:3000) — in a separate terminal
cd apps/frontend
npm run dev
```

---

## Running Tests

```bash
# Backend unit tests
cd apps/backend
npm run test

# Smart contract tests (local Hardhat network)
cd contracts
npx hardhat test
```

---

## Smart Contract

The `ReportRegistry` contract stores a mapping from campaign ID to report hash and timestamp. It is deployed once to Ethereum Sepolia.

```solidity
function record(string memory campaignId, bytes32 reportHash) external onlyOwner
function getRecord(string memory campaignId) external view returns (Record memory)
```

**What is stored on-chain:**
- Campaign UUID (internal platform ID — not personal data)
- SHA-256 hash of the finalized report JSON
- Block timestamp
- Recorder wallet address

**What is never stored on-chain:** user names, email addresses, metric values, file paths, submission content, or any personal information.

### Deploying the contract

```bash
cd contracts
npx hardhat run scripts/deploy.ts --network sepolia
```

Copy the deployed contract address to `REPORT_REGISTRY_ADDRESS` in `.env`.

---

## Report Verification

Anyone with the finalized report JSON can verify it has not been modified:

**Using the platform:**
1. Go to `/verify`
2. Paste or upload the report JSON
3. The platform recomputes the SHA-256 hash and compares it to the on-chain record
4. Result: `VERIFIED`, `ALTERED`, or `NOT_FOUND`

**Manually (without the platform):**
1. Compute the SHA-256 hash of the exact report JSON string
2. Look up the campaign ID in the `ReportRegistry` contract on Sepolia Etherscan
3. Compare the stored `reportHash` to your computed hash

If they match, the report is unchanged since it was recorded.

---

## User Roles

| Role | Can do |
|---|---|
| **Brand** | Create campaigns, define targets, invite influencers, review submissions, trigger assessment, finalize reports |
| **Influencer** | Accept invitations, submit post URLs and metrics, upload evidence |

---

## Project Documents

| Document | Contents |
|---|---|
| [`spec.md`](spec.md) | Product vision, problem statement, features, acceptance criteria |
| [`architecture.md`](architecture.md) | System architecture, API design, data flows, security |
| [`database.md`](database.md) | Full database schema, Prisma schema |
| [`plan.md`](plan.md) | Day-by-day implementation plan with time estimates |
| [`docs/MASTER_PLAN.md`](docs/MASTER_PLAN.md) | Locked project scope and schedule |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Technology and product decision log |
| [`docs/PROGRESS.md`](docs/PROGRESS.md) | Current status, completed work, next steps |

---

## Target Market

Nigerian brands, marketing agencies, e-commerce businesses, and content creators who need an auditable record of influencer campaign performance.

---

*This README will be updated as development progresses. Full installation instructions are confirmed complete on Day 13.*
