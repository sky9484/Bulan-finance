import fhevmPlugin from "@fhevm/hardhat-plugin-v3";
import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin, fhevmPlugin],
  solidity: {
    compilers: [
      { version: "0.8.28", settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } } },
      // The fund contracts that are already live, compiled as they are, so the tests run against the real ones.
      { version: "0.8.24", settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } } },
    ],
    npmFilesToBuild: ["FundShare", "InvestorRegistry", "LendVault", "MockUSDT", "NavOracle", "StableVault", "SubscriptionRouter", "TreasuryLaunch", "mocks/MockSavings", "mocks/MockVenus"].map((n) => `splashz-treasury-contracts/contracts/${n}.sol`),
  },
  networks: {
    // Used with `npx hardhat node`. The chain id must stay 31337: Zama's test stack lives there.
    localhost: { type: "http", chainType: "l1", chainId: 31337, url: "http://127.0.0.1:8545" },
    bscTestnet: {
      type: "http",
      chainType: "l1",
      chainId: 97,
      url: process.env.BSC_TESTNET_RPC_URL || "https://bsc-testnet-rpc.publicnode.com",
      accounts: [configVariable("DEPLOYER_PRIVATE_KEY")],
    },
  },
  verify: { etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") } },
});
