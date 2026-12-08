import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

// Load .env from the contracts directory itself (never the backend .env).
// The contracts .env is gitignored and contains only:
//   SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, ETHERSCAN_API_KEY (all optional during local dev)
dotenv.config();

const sepoliaRpc  = process.env.SEPOLIA_RPC_URL       ?? "";
const deployerKey = process.env.DEPLOYER_PRIVATE_KEY  ?? "";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },

  networks: {
    // Local Hardhat node — used for tests and local deploy smoke-checks.
    hardhat: {},

    // Sepolia testnet — used only when SEPOLIA_RPC_URL and
    // DEPLOYER_PRIVATE_KEY are populated.  Never commit those values.
    sepolia: {
      url: sepoliaRpc,
      accounts: deployerKey ? [deployerKey] : [],
      chainId: 11155111,
    },
  },

  // Etherscan verification (optional for MVP).
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY ?? "",
  },

  // TypeChain generates typed contract wrappers into typechain-types/.
  typechain: {
    outDir: "typechain-types",
    target: "ethers-v6",
  },

  paths: {
    sources:   "./contracts",
    tests:     "./test",
    cache:     "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
