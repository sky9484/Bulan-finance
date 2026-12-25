import { network } from "hardhat";
import fs from "fs";
import path from "path";

/**
 * Addresses of the set that's in use. The website's copy counts, because it's the one in git and the one people see. The other is
 * what `deploy.ts` left on this computer, and it may be an older set.
 */
export function deploymentFile(): string {
  const files = [
    path.join(__dirname, "..", "..", "web", "src", "config", `deployment.${network.name}.json`),
    path.join(__dirname, "..", "deployments", `${network.name}.json`),
  ];
  const file = files.find((f) => fs.existsSync(f));
  if (!file) throw new Error(`No deployment found for ${network.name}. Run scripts/deploy.ts first.`);
  return file;
}

export const readDeployment = () => JSON.parse(fs.readFileSync(deploymentFile(), "utf8"));
