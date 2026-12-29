import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { MarketingMobileNav } from "@/components/marketing/mobile-nav";
import { POLICY_LINKS } from "@/components/marketing/policy-page";
import { SocialLinks } from "@/components/marketing/social-links";
import { getContact, getSiteContent } from "@/lib/site-content";
import { whatsappHref } from "@/lib/site-content-core";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, contact, footer] = await Promise.all([
    getCurrentUser(),
    getContact(),
    getSiteContent("footer"),
  ]);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 md:gap-6">
          <MarketingMobileNav loggedIn={Boolean(user)} />
          {/* Tagline waits for lg: at md the five-link nav appears too, and
              at 768px the pair collide — the tagline wraps over "Features". */}
          <Logo
            tagline="inline"
            taglineClassName="max-lg:hidden"
          />
          <nav className="ml-auto hidden items-center gap-1 md:flex">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/#features">Features</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/#examinations">Examinations</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/#pricing">Pricing</Link>
            </Button>
            {/* The NEW link is the one that waits for lg, not Teams. Six
                links collide with the header at 768px (see the Logo comment
                above), and between md and lg the mobile nav is hidden too —
                so demoting Teams would have left /teams reachable only from
                the footer on portrait tablets and small laptop windows.
                Reviews is still in the footer and the mobile sheet. */}
            <Button variant="ghost" size="sm" asChild className="max-lg:hidden">
              <Link href="/reviews">Reviews</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/teams">Enterprise &amp; Teams</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/about">About</Link>
            </Button>
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {user ? (
              <Button size="sm" asChild>
                <Link href="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/login">Log in</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/register">Start free</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-ink text-[#d8d4cd]">
        <div className="mx-auto w-full max-w-6xl px-4 py-12">
          <div className="flex flex-wrap items-start justify-between gap-8">
            <div className="max-w-xs">
              <Logo
                href={null}
                tagline="stacked"
                taglineClassName="text-[#a9a29b]"
              />
              <p className="mt-4 text-sm text-[#a9a29b]">
                {footer.blurb}
              </p>
              <SocialLinks
                className="mt-4 -ml-2"
                linkClassName="text-[#a9a29b] hover:bg-white/10 hover:text-white"
              />
            </div>
            <div className="flex flex-wrap gap-12 text-sm">
              <div className="space-y-2">
                <p className="font-medium text-white">Product</p>
                <Link href="/#pricing" className="block text-[#a9a29b] hover:text-white">
                  Pricing
                </Link>
                <Link href="/#tutor" className="block text-[#a9a29b] hover:text-white">
                  AI tutor
                </Link>
                <Link href="/reviews" className="block text-[#a9a29b] hover:text-white">
                  Reviews
                </Link>
                <Link href="/teams" className="block text-[#a9a29b] hover:text-white">
                  Teams &amp; Enterprises
                </Link>
                <Link href="/about" className="block text-[#a9a29b] hover:text-white">
                  About
                </Link>
                <Link href="/register" className="block text-[#a9a29b] hover:text-white">
                  Start free
                </Link>
              </div>
              <div className="space-y-2">
                <p className="font-medium text-white">Support</p>
                <Link
                  href="/about#contact"
                  className="block text-[#a9a29b] hover:text-white"
                >
                  Contact
                </Link>
                <a
                  href={whatsappHref(contact)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-[#a9a29b] hover:text-white"
                >
                  WhatsApp {contact.whatsapp}
                </a>
              </div>
              <div className="space-y-2">
                <p className="font-medium text-white">Policies</p>
                {POLICY_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="block text-[#a9a29b] hover:text-white"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-10 border-t border-white/10 pt-6 text-xs leading-relaxed text-[#a9a29b]">
            {footer.disclaimer}
          </p>
          <p className="mt-4 text-xs text-[#6f6a72]">
            © {new Date().getFullYear()} cmeqbank.com
          </p>
        </div>
      </footer>
    </div>
  );
}
