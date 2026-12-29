import type { ReactNode } from "react";

/** Opens in a new tab so reading a policy never loses a half-filled form. */
export function PolicyLink({
  href,
  children,
}: {
  href: "/terms" | "/privacy";
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-primary underline underline-offset-2"
    >
      {children}
    </a>
  );
}
