"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Keeps links to the first version's pages working; a static export has no server redirects. */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to), [router, to]);
  return null;
}
