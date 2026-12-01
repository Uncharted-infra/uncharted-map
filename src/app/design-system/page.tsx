import type { Metadata } from "next";
import { KitGallery } from "@/components/shared-kit/gallery";

export const metadata: Metadata = {
  title: { absolute: "Shared component kit · Uncharted" },
  description: "One shared component system for the Uncharted website and dashboard.",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  return <KitGallery />;
}
