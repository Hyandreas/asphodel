"use client";

import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Plus, Inbox, Archive, LogOut } from "lucide-react";

const links = [
  { href: "/capture", icon: Plus, label: "capture" },
  { href: "/inbox", icon: Inbox, label: "inbox" },
  { href: "/archive", icon: Archive, label: "archive" },
];

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  // Hide nav on capture — it's the void
  if (pathname === "/capture") return null;

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 flex items-center justify-center gap-8 py-4 z-50"
      style={{
        background:
          pathname === "/archive"
            ? "rgba(8, 11, 20, 0.95)"
            : "rgba(0, 0, 0, 0.95)",
        borderTop: "1px solid #2A2A2A",
      }}
    >
      {links.map(({ href, icon: Icon, label }) => {
        const active = pathname === href;
        return (
          <button
            key={href}
            onClick={() => router.push(href)}
            className="flex flex-col items-center gap-1 transition-opacity"
            style={{ opacity: active ? 1 : 0.4 }}
          >
            <Icon size={18} strokeWidth={1.5} style={{ color: "#E8E8E8" }} />
            <span
              className="text-[10px]"
              style={{ color: "#909090", fontFamily: "var(--font-mono)" }}
            >
              {label}
            </span>
          </button>
        );
      })}
      <button
        onClick={handleLogout}
        className="flex flex-col items-center gap-1 opacity-40 hover:opacity-100 transition-opacity"
      >
        <LogOut size={18} strokeWidth={1.5} style={{ color: "#E8E8E8" }} />
        <span
          className="text-[10px]"
          style={{ color: "#909090", fontFamily: "var(--font-mono)" }}
        >
          exit
        </span>
      </button>
    </nav>
  );
}
