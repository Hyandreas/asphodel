import Link from "next/link";
import type { ReactNode } from "react";
import { VoidBackdrop } from "@/components/void-backdrop";

interface VoidAuthShellProps {
  description: string;
  footerHref: string;
  footerLabel: string;
  footerText: string;
  children: ReactNode;
}

export function VoidAuthShell({
  description,
  footerHref,
  footerLabel,
  footerText,
  children,
}: VoidAuthShellProps) {
  return (
    <div className="void-frame min-h-screen overflow-hidden bg-black">
      <VoidBackdrop variant="auth" />

      <div className="relative z-10 flex min-h-screen items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <div className="void-auth-panel">
            <div className="void-auth-panel__pulse" />

            <div className="mb-8 space-y-2">
              <h1 className="text-3xl font-semibold tracking-[0.16em] text-[#E8E8E8]">
                asphodel
              </h1>
              <p className="max-w-xs text-sm leading-7 text-[#8A8A8A]">
                {description}
              </p>
            </div>

            {children}

            <p className="mt-7 text-center text-xs text-[#404040]">
              {footerText}{" "}
              <Link href={footerHref} className="text-[#8A8A8A] underline decoration-[#4A4A4A] underline-offset-3">
                {footerLabel}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
