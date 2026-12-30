"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { featuresAt, type FeatureKey } from "@/lib/whats-new-core";

type WhatsNew = { unseen: readonly FeatureKey[]; dismissAll: () => void };

const WhatsNewContext = createContext<WhatsNew>({
  unseen: [],
  dismissAll: () => {},
});

export const useWhatsNew = () => useContext(WhatsNewContext);

/**
 * Holds the features this person hasn't seen, for the dashboard card and the
 * menu badges. The layout that loads `initial` doesn't render again when
 * moving between pages, so opening a feature's page is noticed here.
 */
export function WhatsNewProvider({
  initial,
  children,
}: {
  initial: readonly FeatureKey[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [seen, setSeen] = useState<readonly FeatureKey[]>([]);
  const saved = useRef(new Set<FeatureKey>());

  const unseen = useMemo(
    () => initial.filter((key) => !seen.includes(key)),
    [initial, seen]
  );

  // Set while rendering, not in an effect, so the badge of the page being
  // opened never shows for a frame.
  const opened = featuresAt(pathname).filter((key) => unseen.includes(key));
  if (opened.length > 0) setSeen([...seen, ...opened]);

  useEffect(() => {
    const features = seen.filter((key) => !saved.current.has(key));
    if (features.length === 0) return;
    features.forEach((key) => saved.current.add(key));
    // If this fails, the announcement comes back on the next full load.
    fetch("/api/whats-new/seen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ features }),
      keepalive: true,
    }).catch(() => {});
  }, [seen]);

  const value = useMemo(
    () => ({
      unseen,
      dismissAll: () => setSeen((before) => [...before, ...unseen]),
    }),
    [unseen]
  );

  return <WhatsNewContext value={value}>{children}</WhatsNewContext>;
}
