"use client";

import dynamic from "next/dynamic";
import { AppSkeleton } from "../legacy/components/common/Skeleton";

const EstateoApp = dynamic(() => import("../legacy/App"), {
  ssr: false,
  loading: () => <AppSkeleton />,
});

export default function LegacyFrontend() {
  return <EstateoApp />;
}
