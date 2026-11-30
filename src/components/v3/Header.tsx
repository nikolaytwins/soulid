"use client";

import { Link, usePathname } from "@/i18n/routing";
import { V3Logo } from "./Logo";
import { V3UserCluster } from "./UserCluster";
import type { NavStar } from "@/lib/domain/nav-stars";

export function V3Header({
  locale,
  user,
  stars = []
}: {
  locale: string;
  user: { name?: string | null; email?: string | null; role?: string } | null;
  stars?: NavStar[];
}) {
  const pathname = usePathname();
  // Star page has its own top bar inside StarExperience
  if (pathname.startsWith("/star/")) return null;

  return (
    <div className="mx-auto flex max-w-[1320px] items-center gap-2 px-[clamp(12px,3vw,48px)] pb-3 pt-[max(12px,env(safe-area-inset-top))] sm:gap-4 sm:pb-6 sm:pt-[max(24px,env(safe-area-inset-top))]">
      <Link href="/" className="flex min-w-0 flex-1 items-center no-underline">
        <V3Logo />
      </Link>
      <V3UserCluster locale={locale} user={user} stars={stars} />
    </div>
  );
}
