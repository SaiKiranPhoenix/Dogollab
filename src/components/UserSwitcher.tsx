"use client";

import type { UserSummary } from "@/types/dogollab";

interface UserSwitcherProps {
  users: UserSummary[];
  activeUser: UserSummary | null;
  onSwitch: (userId: string) => Promise<void> | void;
  disabled?: boolean;
}

export function UserSwitcher({
  users,
  activeUser,
  onSwitch,
  disabled = false,
}: UserSwitcherProps) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="font-medium text-slate-600 whitespace-nowrap">
        Acting as:
      </span>
      <select
        aria-label="Acting as user"
        value={activeUser?.id ?? ""}
        disabled={disabled || users.length === 0}
        onChange={(event) => {
          const nextId = event.target.value;
          if (nextId) {
            void onSwitch(nextId);
          }
        }}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {users.length === 0 ? (
          <option value="">Loading users...</option>
        ) : (
          users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name} ({user.email})
            </option>
          ))
        )}
      </select>
    </label>
  );
}
