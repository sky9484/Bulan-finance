import type { ReactNode } from "react";
import { StatusTag, Tag, type Status } from "./ui";
import { WalletButton } from "./WalletButton";

export const PageHead = ({ title, status, children }: { title: string; status?: Status; children?: ReactNode }) => (
  <header className="bar1">
    <h1>{title}</h1>
    <div>{children}{status && status !== "Testnet" && <StatusTag s={status} />}<Tag>BNB testnet</Tag><WalletButton /></div>
  </header>
);
