import type { Metadata } from "next";
import Link from "next/link";
import { PrototypeProvider } from "@/components/design-prototype/provider";
import "@/components/shared-kit/shared-kit.css";
import "@/components/design-prototype/prototype.css";

export const metadata: Metadata = { title: { absolute: "Uncharted product design previews" }, robots: { index: false, follow: false } };

export default function PrototypeLayout({ children }: { children: React.ReactNode }) {
  return <PrototypeProvider><div className="uc-kit uc-prototype"><div className="uc-prototype-banner"><strong>Design prototype · fictional data</strong><span>No real auth, role changes, messages or payments.</span><Link href="/design-system/screens">All screens ↗</Link><Link href="/design-system">Shared kit ↗</Link></div>{children}</div></PrototypeProvider>;
}
