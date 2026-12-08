import { expect } from "chai";
import { ethers } from "hardhat";
import { ReportRegistry } from "../typechain-types";

// A deterministic fake SHA-256 hash for use in tests.
const FAKE_HASH = ethers.id("test-report-content") as `0x${string}`;
// A second distinct hash.
const FAKE_HASH_2 = ethers.id("another-report-content") as `0x${string}`;

const CAMPAIGN_ID = "campaign-uuid-1234";

describe("ReportRegistry", function () {
  let registry: ReportRegistry;
  let owner: ReturnType<typeof ethers.getSigners> extends Promise<infer T>
    ? T[number]
    : never;
  let other: ReturnType<typeof ethers.getSigners> extends Promise<infer T>
    ? T[number]
    : never;

  beforeEach(async function () {
    [owner, other] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("ReportRegistry");
    registry = (await Factory.deploy()) as ReportRegistry;
    await registry.waitForDeployment();
  });

  // ---------------------------------------------------------------------------
  // Deployment
  // ---------------------------------------------------------------------------
  describe("deployment", function () {
    it("sets the deployer as owner", async function () {
      expect(await registry.owner()).to.equal(owner.address);
    });
  });

  // ---------------------------------------------------------------------------
  // record() — happy path
  // ---------------------------------------------------------------------------
  describe("record()", function () {
    it("stores the hash and emits HashRecorded", async function () {
      const tx = await registry.record(CAMPAIGN_ID, FAKE_HASH);
      const receipt = await tx.wait();

      // Verify the event was emitted with correct arguments.
      await expect(tx)
        .to.emit(registry, "HashRecorded")
        .withArgs(CAMPAIGN_ID, FAKE_HASH, await getBlockTimestamp(receipt!), owner.address);
    });

    it("stores timestamp at the block time", async function () {
      const tx = await registry.record(CAMPAIGN_ID, FAKE_HASH);
      const receipt = await tx.wait();
      const blockTs = await getBlockTimestamp(receipt!);

      const [, timestamp] = await registry.getRecord(CAMPAIGN_ID);
      expect(timestamp).to.equal(blockTs);
    });

    it("stores the recorder address", async function () {
      await registry.record(CAMPAIGN_ID, FAKE_HASH);
      const [, , recorder] = await registry.getRecord(CAMPAIGN_ID);
      expect(recorder).to.equal(owner.address);
    });

    it("stores distinct hashes for different campaign IDs", async function () {
      await registry.record("campaign-A", FAKE_HASH);
      await registry.record("campaign-B", FAKE_HASH_2);

      const [hashA] = await registry.getRecord("campaign-A");
      const [hashB] = await registry.getRecord("campaign-B");

      expect(hashA).to.equal(FAKE_HASH);
      expect(hashB).to.equal(FAKE_HASH_2);
    });
  });

  // ---------------------------------------------------------------------------
  // record() — access control
  // ---------------------------------------------------------------------------
  describe("record() — access control", function () {
    it("reverts when called by a non-owner", async function () {
      await expect(
        registry.connect(other).record(CAMPAIGN_ID, FAKE_HASH)
      ).to.be.revertedWithCustomError(registry, "OwnableUnauthorizedAccount");
    });
  });

  // ---------------------------------------------------------------------------
  // record() — duplicate campaign ID
  // ---------------------------------------------------------------------------
  describe("record() — duplicate campaign ID", function () {
    it("reverts with AlreadyRecorded on second write for same campaign", async function () {
      await registry.record(CAMPAIGN_ID, FAKE_HASH);

      await expect(
        registry.record(CAMPAIGN_ID, FAKE_HASH_2)
      ).to.be.revertedWithCustomError(registry, "AlreadyRecorded")
        .withArgs(CAMPAIGN_ID);
    });

    it("does not let owner overwrite a record even with the same hash", async function () {
      await registry.record(CAMPAIGN_ID, FAKE_HASH);

      await expect(
        registry.record(CAMPAIGN_ID, FAKE_HASH)
      ).to.be.revertedWithCustomError(registry, "AlreadyRecorded");
    });
  });

  // ---------------------------------------------------------------------------
  // record() — input validation
  // ---------------------------------------------------------------------------
  describe("record() — input validation", function () {
    it("reverts when campaignId is an empty string", async function () {
      await expect(
        registry.record("", FAKE_HASH)
      ).to.be.revertedWithCustomError(registry, "InvalidInput");
    });

    it("reverts when reportHash is zero bytes32", async function () {
      await expect(
        registry.record(CAMPAIGN_ID, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(registry, "InvalidInput");
    });
  });

  // ---------------------------------------------------------------------------
  // getRecord() — happy path
  // ---------------------------------------------------------------------------
  describe("getRecord()", function () {
    it("returns a zero struct for an unknown campaign ID", async function () {
      const [reportHash, timestamp, recorder] = await registry.getRecord("unknown-id");

      expect(reportHash).to.equal(ethers.ZeroHash);
      expect(timestamp).to.equal(0n);
      expect(recorder).to.equal(ethers.ZeroAddress);
    });

    it("returns the correct hash after recording", async function () {
      await registry.record(CAMPAIGN_ID, FAKE_HASH);
      const [reportHash] = await registry.getRecord(CAMPAIGN_ID);
      expect(reportHash).to.equal(FAKE_HASH);
    });

    it("is callable by any address (no auth required)", async function () {
      await registry.record(CAMPAIGN_ID, FAKE_HASH);
      // `other` has no special role — should still be able to read.
      const [reportHash] = await registry.connect(other).getRecord(CAMPAIGN_ID);
      expect(reportHash).to.equal(FAKE_HASH);
    });
  });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  async function getBlockTimestamp(
    receipt: Awaited<ReturnType<Awaited<ReturnType<typeof registry.record>>["wait"]>>
  ): Promise<bigint> {
    const block = await ethers.provider.getBlock(receipt!.blockNumber);
    return BigInt(block!.timestamp);
  }
});
