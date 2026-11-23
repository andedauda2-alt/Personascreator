# PersonasCreator — Product Definition

**Version:** 0.1 — Initial Draft  
**Date:** November 23, 2026  
**Status:** Working document

---

## 1. Product Vision

PersonasCreator is an independent campaign verification platform that gives Nigerian brands, marketing agencies, and e-commerce businesses a tamper-evident record of influencer campaign performance. Advertisers define what they need, influencers submit evidence of what they delivered, and the platform provides an auditable trail that neither party can quietly alter after the fact.

The defining integrity guarantee is a cryptographic hash of each finalized campaign report recorded on the Ethereum Sepolia testnet. This proves the report has not been changed since it was filed. It does not prove that any underlying metric reflects genuine human engagement — the platform states this distinction clearly everywhere a hash appears.

---

## 2. Problem Statement

Brands and agencies pay influencers based on performance metrics — reach, impressions, engagement rate, link clicks. Those metrics are almost always supplied by the same party receiving payment, with no independent audit. The result is a trust gap:

- Follower counts and engagement rates may be inflated by purchased followers or engagement pods.
- Screenshots and exported CSVs can be edited before submission.
- There is no standard for what evidence is required or how it is evaluated.
- Once a campaign closes and payment is made, there is little recourse if discrepancies surface later.

This is not a problem unique to bad actors. Even honest influencers have no reliable way to prove their figures were not manipulated after submission.

---

## 3. Target Users

| Segment | Description |
|---|---|
| Nigerian brands | Consumer and B2B companies running social media campaigns locally |
| Marketing agencies | Agencies managing campaigns on behalf of brand clients |
| E-commerce businesses | Online retailers using influencer reach to drive product sales |
| Influencers and content creators | Individuals or small creator teams contracted to run campaign content |

**Primary persona for MVP:** A marketing manager at a Nigerian brand or agency who creates a campaign, invites one influencer, reviews submitted evidence, and wants a verifiable record of the final report.

---

## 4. User Roles

### Brand / Advertiser
Creates campaigns, sets budgets, defines deliverables and performance targets, reviews submitted evidence, approves or flags reports, and initiates report finalization and blockchain recording.

### Influencer / Campaign Partner
Receives campaign invitations, submits social media post URLs and supporting evidence, views campaign requirements, and receives notification when a report is finalized.

### Platform (System)
Evaluates submitted evidence against campaign requirements, generates finalized reports, computes report hashes, writes the hash and campaign reference to the Ethereum Sepolia testnet, and surfaces verification status to both parties.

> **Out of scope for MVP:** A separate Agency role managing multiple brand accounts, an Admin console, and third-party API integrations with social platforms.

---

## 5. Main Features

### 5.1 Campaign Management
- Brands create a campaign with a name, description, target platform (e.g. Instagram, TikTok), start and end dates, budget, and minimum performance targets (e.g. reach ≥ 50,000, engagement rate ≥ 3%).
- Campaigns move through defined statuses: Draft → Active → Under Review → Finalized.

### 5.2 Influencer Invitation and Onboarding
- Brands invite influencers by email.
- Invited influencers register or log in and are associated with the campaign.
- Influencers can view the campaign brief, deliverables, and reporting requirements before accepting.

### 5.3 Evidence Submission
- Influencers submit one or more social media post URLs.
- Influencers upload supporting screenshots or export files (PDF, PNG, JPEG) showing post analytics.
- Each submission is timestamped and stored with the submitting user's identity.
- Submissions are immutable once filed; a resubmission creates a new version record.

### 5.4 Performance Assessment
- The platform compares submitted metric values (entered by the influencer alongside evidence) against the campaign's defined targets.
- Assessment results are recorded as: Met, Partially Met, or Not Met for each target.
- The platform flags discrepancies: missing evidence, metric values that do not match uploaded screenshots in an obvious way, or submissions received outside the campaign window.
- **The platform does not independently verify figures from social APIs in the MVP.** Assessment is based on submitted values and uploaded evidence reviewed by the brand.

### 5.5 Report Generation
- Once all submissions are reviewed, the brand marks the campaign as ready to finalize.
- The platform compiles a structured campaign report containing: campaign metadata, submitted post URLs, declared metric values, assessment results, and any flags raised.
- The report is rendered as a human-readable summary and stored as a canonical JSON document.

### 5.6 Cryptographic Integrity Recording
- When the brand finalizes a report, the platform computes a SHA-256 hash of the canonical JSON report document.
- The platform records the hash alongside the campaign ID and finalization timestamp on the Ethereum Sepolia testnet via a simple smart contract.
- The on-chain transaction hash (Sepolia txid) is stored and displayed alongside the report.
- **What this proves:** The report content has not been modified since the moment of recording.
- **What this does not prove:** That any metric reflects real human activity, or that submitted screenshots are authentic.

### 5.7 Report Verification
- Any party with the original report JSON and the Sepolia transaction details can recompute the hash and compare it to the on-chain value.
- The platform provides a verification page where a user uploads or pastes a report JSON and the platform checks it against the recorded hash automatically.
- Verification result is shown as: Verified (hash matches), Altered (hash does not match), or Not Found (no on-chain record for this campaign).

### 5.8 Authentication and Access Control
- Email and password authentication with session tokens.
- Brands and influencers have separate dashboard views.
- Campaign data is only visible to the brand that created it and the influencers invited to it.

---

## 6. MVP Boundaries

### In scope
- One campaign, one influencer, one report cycle, demonstrated end to end.
- Campaign creation by a brand user.
- Influencer invitation by email, registration, and acceptance.
- Evidence submission (post URLs + file uploads).
- Manual metric entry alongside uploaded evidence.
- Platform assessment against defined targets.
- Report generation (JSON + human-readable view).
- SHA-256 hash computation and recording on Ethereum Sepolia.
- Report verification page (hash check against on-chain record).
- Basic authentication for brand and influencer roles.

### Out of scope for MVP
- Social platform API integrations (Instagram Graph API, TikTok API, etc.).
- Automated detection of fake followers or bot traffic.
- Payment processing or escrow.
- Agency role or multi-brand account management.
- Mobile application.
- Multi-language support.
- Notifications beyond basic email (no SMS, push).
- Mainnet Ethereum deployment.
- Exportable compliance PDFs.

---

## 7. Business Value

**For brands and agencies**  
Provides a defensible record of what was agreed and what was delivered. Reduces disputes over whether metrics were altered after payment. Creates a standard evidence trail usable in internal audits or client reporting.

**For influencers**  
Protects honest creators. A verified report proves their submitted figures were not changed by any party after submission, defending their reputation if numbers are later questioned.

**For the market**  
Addresses a trust gap that is well-known but rarely solved at the SME level in Nigeria. A lightweight, affordable verification layer can become a de facto standard for agency–influencer contracts as the creator economy grows.

---

## 8. Main Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Influencers submit fabricated screenshots | High | High | Platform flags submissions; brand reviewer is the final human check. Clearly document that the platform does not authenticate screenshots. |
| Ethereum Sepolia RPC unreliable during demo | Medium | High | Cache the last successful transaction hash; retry logic with exponential backoff; have a fallback recorded hash ready for the demo. |
| Scope creep beyond 14-day window | High | Medium | Hard MVP boundary list above; defer everything not on the In Scope list. |
| Smart contract vulnerability | Low | Medium | Contract logic is minimal (store a hash + timestamp); no funds held on-chain. Use a well-audited pattern. |
| Misrepresentation of blockchain guarantee | Medium | High | UI copy and report language explicitly state what the hash does and does not prove, in plain language. |
| File storage size / cost | Low | Low | Limit uploaded evidence files to 10 MB per submission, 50 MB per campaign in MVP. |

---

## 9. Measurable Acceptance Criteria

The MVP is considered complete when all of the following can be demonstrated without error:

1. **Campaign creation:** A brand user creates a campaign with name, platform, dates, budget, and at least one performance target. The campaign appears in the brand dashboard with status "Draft."

2. **Influencer invitation:** The brand invites an influencer by email. The influencer registers, logs in, and sees the campaign brief and deliverables.

3. **Evidence submission:** The influencer submits at least one post URL, enters declared metric values, and uploads at least one supporting screenshot. The submission is recorded with a timestamp.

4. **Assessment:** The platform evaluates the submitted metrics against the campaign targets and displays a result of Met, Partially Met, or Not Met for each target.

5. **Report generation:** The brand finalizes the campaign. The platform generates a structured JSON report and a human-readable summary containing all required fields (campaign metadata, submissions, metric values, assessment results).

6. **Blockchain recording:** The platform computes the SHA-256 hash of the report JSON and writes it to Ethereum Sepolia. A valid Sepolia transaction hash is returned and stored. The operation completes within 60 seconds under normal testnet conditions.

7. **Report integrity display:** The finalized report view displays the Sepolia transaction hash, the report hash, and a plain-language statement of what the hash proves and does not prove.

8. **Verification:** A user visits the verification page, uploads the original report JSON, and the platform returns "Verified." If the JSON is modified and re-uploaded, the platform returns "Altered."

9. **Access control:** A logged-in influencer cannot view or access campaigns they were not invited to. A logged-in brand cannot see another brand's campaigns.

10. **Demo stability:** The full workflow above can be run end to end at least twice consecutively without a crash, an unhandled error, or a failed blockchain transaction.

---

*This document defines scope and intent only. Implementation architecture, technology stack selection, and task breakdown are addressed in subsequent specification documents.*
