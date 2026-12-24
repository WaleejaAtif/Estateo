"use client";

import dynamic from "next/dynamic";

const EstateoApp = dynamic(() => import("../legacy/App"), {
  ssr: false,
  loading: () => (
    <main
      role="status"
      style={{ padding: "2rem", background: "#120e0a", color: "#f6f1ea" }}
    >
      Loading Trades Nexus...
    </main>
  ),
});

export default function LegacyFrontend() {
  return <EstateoApp />;
}
