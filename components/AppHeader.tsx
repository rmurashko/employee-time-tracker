"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function AppHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const [hasAdminKey, setHasAdminKey] = useState(false);

  function refreshAdminState() {
    try {
      const key = sessionStorage.getItem("ADMIN_KEY");
      const expRaw = sessionStorage.getItem("ADMIN_KEY_EXPIRES_AT");
      const expiresAt = expRaw ? Number(expRaw) : 0;

      // No key or no expiry? treat as locked
      if (!key || !expiresAt) {
        setHasAdminKey(false);
        return;
      }

      // Expired? clear and lock
      if (Date.now() > expiresAt) {
        sessionStorage.removeItem("ADMIN_KEY");
        sessionStorage.removeItem("ADMIN_KEY_EXPIRES_AT");
        setHasAdminKey(false);
        return;
      }

      setHasAdminKey(true);
    } catch {
      setHasAdminKey(false);
    }
  }

  useEffect(() => {
    refreshAdminState();

    const onUpdated = () => refreshAdminState();
    window.addEventListener("admin-key-updated", onUpdated);

    // Re-check every 30 seconds so it expires "live"
    const interval = window.setInterval(refreshAdminState, 30_000);

    return () => {
      window.removeEventListener("admin-key-updated", onUpdated);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        padding: 16,
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        background: "white",
      }}
    >
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <div style={{ width: 44, height: 44, position: "relative" }}>
          <Image
            src="/Starboard Logo.png"
            alt="Starboard logo"
            fill
            style={{ objectFit: "contain" }}
          />
        </div>

        <div>
          <div style={{ fontSize: 20, fontWeight: 900 }}>{title}</div>
          {subtitle && <div style={{ opacity: 0.7, marginTop: 2 }}>{subtitle}</div>}
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "flex-end" }}>
        <Link href="/kiosk">Kiosk</Link>
        <Link href="/timesheet">Timesheet</Link>

        {hasAdminKey && <Link href="/payroll">Payroll</Link>}
        {hasAdminKey && <Link href="/admin">Admin</Link>}
      </div>
    </div>
  );
}
