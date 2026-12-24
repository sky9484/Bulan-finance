import { PairScreen } from "@/components/PairScreen";

export default async function PairPage({ params }: { params: Promise<{ pair: string }> }) {
  return <PairScreen slug={(await params).pair.toLowerCase()} />;
}
