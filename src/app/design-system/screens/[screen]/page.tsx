import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrototypeWorkspace } from "@/components/design-prototype/workspace";
import { previewRoleSchema, prototypeScreens } from "@/lib/data/design-prototype";

type Props = { params: Promise<{ screen: string }>; searchParams: Promise<{ role?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { screen } = await params;
  const title = prototypeScreens.find(item => item.id === screen)?.title ?? "Not found";
  return { title: { absolute: `${title} · Uncharted design preview` } };
}

export default async function ScreenPage({ params, searchParams }: Props) {
  const [{ screen: id }, query] = await Promise.all([params, searchParams]);
  const screen = prototypeScreens.find(item => item.id === id);
  if (!screen) notFound();
  const parsedRole = previewRoleSchema.safeParse(query.role);
  const role = parsedRole.success ? parsedRole.data : screen.id === "manager" ? "manager" : screen.id === "staff" || screen.id === "access" ? "staff" : "owner";
  return <PrototypeWorkspace key={`${screen.id}:${role}`} screen={screen.id} role={role} />;
}
