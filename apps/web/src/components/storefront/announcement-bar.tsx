"use client";

import { X } from "lucide-react";
import { useState } from "react";
import Link from "next/link";

interface Announcement {
  message: string;
  linkUrl?: string | null;
  linkText?: string | null;
  bgColor: string;
  textColor: string;
}

export default function AnnouncementBar({ announcement }: { announcement: Announcement }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <div
      className="relative flex items-center justify-center px-4 py-2 text-sm font-medium"
      style={{ backgroundColor: announcement.bgColor, color: announcement.textColor }}
    >
      <span>
        {announcement.message}
        {announcement.linkUrl && (
          <Link
            href={announcement.linkUrl}
            className="ml-2 underline underline-offset-2 hover:no-underline"
          >
            {announcement.linkText ?? "Learn more"}
          </Link>
        )}
      </span>
      <button
        onClick={() => setDismissed(true)}
        className="absolute right-4 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100"
        aria-label="Dismiss announcement"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
