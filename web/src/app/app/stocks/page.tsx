import { Suspense } from "react";
import { StocksScreen } from "@/components/StocksScreen";

export default function StocksPage() {
  return <Suspense><StocksScreen /></Suspense>;
}
