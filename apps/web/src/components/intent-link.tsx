"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A `Link` that prefetches once somebody shows they might press it — a pointer
 * over it, a finger on it, the keyboard on it — rather than as soon as it is on
 * screen.
 *
 * Every page here is dynamic with a `loading.tsx`, so each prefetch renders the
 * layouts down to it: `requireCompanyContext`, the bell's count, a function
 * invocation and a handful of queries. And every Server Action that revalidates
 * empties the router's whole client cache, so saving a job sent every visible
 * link back for its prefetch — the sidebar and the job's cards, some thirty-five
 * requests nobody was about to use. Hovering comes before the click, so the
 * skeleton still shows at once for the link that is actually pressed.
 *
 * For links that sit on every screen or in a cluster. A single link where the
 * next step is obvious can keep `next/link`'s own behaviour.
 */
export function IntentLink({
  onMouseEnter,
  onTouchStart,
  onFocus,
  ...props
}: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [intent, setIntent] = useState(false);

  return (
    <Link
      {...props}
      prefetch={intent ? null : false}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
    />
  );
}
