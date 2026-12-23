import { Suspense } from "react";
import { YieldScreen } from "@/components/YieldScreen";
import { Skel } from "@/components/ui";

export default function YieldPage() {
  return <Suspense fallback={<div className="panel"><Skel w={220} /></div>}><YieldScreen /></Suspense>;
}
