import { MetricCard, Skeleton } from "@/components/shared-kit/controls";

export default function FinanceLoading() {
  return <div role="status" aria-label="Loading owner reports" className="grid gap-6"><Skeleton className="h-12 w-56" /><div className="grid gap-4 sm:grid-cols-2">{["Gross sales", "Average order", "Ingredient contribution", "Ingredient margin"].map(label => <MetricCard key={label} label={label} value="" detail="Loading sample report" loading />)}</div><Skeleton className="h-64 w-full" /></div>;
}
