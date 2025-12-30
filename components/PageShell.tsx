"use client";

import React from "react";

export default function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          // deep navy base + soft silver glows
          "radial-gradient(900px 500px at 15% 0%, rgba(255,255,255,0.10), transparent 60%)," +
          "radial-gradient(700px 420px at 95% 10%, rgba(192,192,192,0.22), transparent 55%)," +
          "radial-gradient(900px 520px at 40% 115%, rgba(11,31,58,0.35), transparent 60%)," +
          "linear-gradient(180deg, #08162a 0%, #0b1f3a 40%, #0a1830 100%)",
        padding: 16,
        color: "#0b1f3a",
      }}
    >
      {/* Subtle “frost” container so content reads well on phones */}
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: 12,
        }}
      >
        {children}
      </div>
    </div>
  );
}
