import { network } from "hardhat";
import fs from "fs";
import path from "path";

/**
 * Addresses of the last deployment. `deploy.ts` writes the same file in two places, and only the website's copy is in
 * git, so a fresh clone reads that one.
 */
export function deploymentFile(): string {
  const files = [
    path.join(__dirname, "..", "deployments", `${network.name}.json`),
    path.join(__dirname, "..", "..", "web", "src", "config", `deployment.${network.name}.json`),
  ];
  const file = files.find((f) => fs.existsSync(f));
  if (!file) throw new Error(`No deployment found for ${network.name}. Run scripts/deploy.ts first.`);
  return file;
}

export const readDeployment = () => JSON.parse(fs.readFileSync(deploymentFile(), "utf8"));
