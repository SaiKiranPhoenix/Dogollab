"use client";

import { LogOut } from "lucide-react";
import Image from "next/image";
import { signOut } from "next-auth/react";
import { getInitials } from "@/lib/format";
import type { UserSummary } from "@/types/dogollab";

interface NavbarAuthProps {
  activeUser: UserSummary;
}

export function NavbarAuth({ activeUser }: NavbarAuthProps) {
  const displayName = activeUser.name || activeUser.email;
  const avatarUrl = activeUser.image ?? null;

  return (
    <div className="flex items-center gap-2.5">
      <div
        title={activeUser.email}
        className="flex items-center gap-2 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1"
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={displayName}
            width={22}
            height={22}
            unoptimized
            className="h-5.5 w-5.5 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-[#625efd]/12 text-[10px] font-semibold text-[#625efd]">
            {getInitials(displayName)}
          </span>
        )}
        <div className="hidden min-w-0 sm:block">
          <p className="max-w-36 truncate text-[12px] font-medium leading-tight text-[#0E152B]">
            {displayName}
          </p>
          <p className="max-w-40 truncate text-[10px] leading-tight text-[#5B6275]">
            {activeUser.email}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void signOut({ callbackUrl: "/" })}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6F0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#0E152B] transition-colors duration-150 hover:border-[#D1D5DB] hover:bg-neutral-50"
      >
        <LogOut className="h-3.5 w-3.5 text-[#5B6275]" />
        <span className="hidden sm:inline">Sign out</span>
      </button>
    </div>
  );
}
