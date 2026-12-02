import {
  Alert,
  Card,
  CardContent,
  StatusBadge,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared-kit/controls";
import { getInventoryDemo } from "@/lib/data/inventory-demo";

export default function InventoryPage() {
  const { recommendation, items } = getInventoryDemo();

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">Fixed demo snapshot · Stock and usage are illustrative</p>
      <Alert title={recommendation.title} tone="info">{recommendation.detail}</Alert>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          <div role="region" aria-label="Ingredient stock table, scroll horizontally for all columns" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 [&>div]:overflow-visible">
          <Table className="min-w-[620px] border-0">
            <TableCaption className="sr-only">
              Ingredient stock, weekly usage, estimated days left, and reorder status.
            </TableCaption>
            <TableHeader>
              <TableRow className="bg-sand-deep">
                <TableHead scope="col" className="font-mono text-xs font-bold uppercase">
                  Ingredient
                </TableHead>
                <TableHead scope="col" className="text-right font-mono text-xs font-bold uppercase">
                  On hand
                </TableHead>
                <TableHead scope="col" className="text-right font-mono text-xs font-bold uppercase">
                  Per week
                </TableHead>
                <TableHead scope="col" className="text-right font-mono text-xs font-bold uppercase">
                  Days left
                </TableHead>
                <TableHead scope="col">
                  <span className="sr-only">Reorder status</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} className="h-14">
                  <TableCell className="whitespace-nowrap font-medium">
                    {item.ingredient}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-sm font-bold tabular-nums text-muted-foreground">
                    {item.onHand}{item.unit && ` ${item.unit}`}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-sm font-bold tabular-nums text-muted-foreground">
                    {item.perWeek}{item.unit && ` ${item.unit}`}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-bold tabular-nums">
                    {item.daysLeft}d
                  </TableCell>
                  <TableCell className="text-right">
                    {item.reorder && (
                      <StatusBadge tone="attention">Reorder</StatusBadge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
