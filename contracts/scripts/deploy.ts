/**
 * ReportRegistry deployment script.
 *
 * Usage:
 *   Local Hardhat node:
 *     npx hardhat run scripts/deploy.ts --network localhost
 *
 *   Sepolia testnet (requires SEPOLIA_RPC_URL + DEPLOYER_PRIVATE_KEY in contracts/.env):
 *     npx hardhat run scripts/deploy.ts --network sepolia
 *
 * After a successful Sepolia deployment, copy the printed contract address
 * into apps/backend/.env as REPORT_REGISTRY_ADDRESS.
 *
 * Optional Etherscan verification (requires ETHERSCAN_API_KEY in contracts/.env):
 *   npx hardhat verify --network sepolia <DEPLOYED_ADDRESS>
 */

import { ethers, network } from "hardhat";

async function main(): Promise<void> {
  const [deployer] = await ethers.getSigners();

  console.log("────────────────────────────────────────────────────");
  console.log("Deploying ReportRegistry");
  console.log("  Network :", network.name);
  console.log("  Deployer:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("  Balance :", ethers.formatEther(balance), "ETH");
  console.log("────────────────────────────────────────────────────");

  // Deploy
  const Factory = await ethers.getContractFactory("ReportRegistry");
  const registry = await Factory.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  const deployTx = registry.deploymentTransaction();

  console.log("\n✅ ReportRegistry deployed");
  console.log("  Contract address :", address);
  if (deployTx) {
    console.log("  Transaction hash :", deployTx.hash);
    const receipt = await deployTx.wait(1);
    if (receipt) {
      console.log("  Block number     :", receipt.blockNumber);
      console.log("  Gas used         :", receipt.gasUsed.toString());
    }
  }

  // Print what to add to backend/.env
  console.log("\n────────────────────────────────────────────────────");
  console.log("Add the following to apps/backend/.env:");
  console.log(`  REPORT_REGISTRY_ADDRESS=${address}`);

  if (network.name === "sepolia" && deployTx) {
    console.log("\n  Etherscan link:");
    console.log(`  https://sepolia.etherscan.io/address/${address}`);
    console.log("\n  To verify the source code:");
    console.log(`  npx hardhat verify --network sepolia ${address}`);
  }

  console.log("────────────────────────────────────────────────────");
}

main()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
