"use client";

import { useEffect, useState } from "react";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function BigClock() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 250);
    return () => clearInterval(t);
  }, []);

  const h = now.getHours();
  const hh = h % 12 || 12;
  const ampm = h >= 12 ? "PM" : "AM";
  const time = `${hh}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${ampm}`;

  const date = now.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  return (
    <div
      style={{
        marginTop: 14,
        marginBottom: 14,
        borderRadius: 18,
        padding: 14,
        border: "1px solid rgba(255,255,255,0.18)",
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.06) 100%)",
        boxShadow: "0 18px 40px rgba(0,0,0,0.20)",
        backdropFilter: "blur(10px)",
      }}
    >
      <div
        style={{
          borderRadius: 14,
          padding: "14px 16px",
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.90) 100%)",
          border: "1px solid rgba(11,31,58,0.14)",
          boxShadow: "0 10px 22px rgba(0,0,0,0.10)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontWeight: 1000,
            letterSpacing: 0.5,
            fontSize: 36,
            lineHeight: 1.1,
            color: "#0b1f3a",
            textShadow: "0 1px 0 rgba(255,255,255,0.35)",
          }}
        >
          {time}
        </div>

        <div style={{ marginTop: 6, fontWeight: 800, color: "rgba(11,31,58,0.75)" }}>
          {date}
        </div>
      </div>
    </div>
  );
}
