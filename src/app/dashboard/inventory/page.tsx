import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getInventoryDemo } from "@/lib/data/inventory-demo";

export default function InventoryPage() {
  const { recommendation, items } = getInventoryDemo();

  return (
    <div className="space-y-4">
      <Card className="bg-blue">
        <CardContent className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-1 size-3 shrink-0 border-2 border-border bg-secondary-background"
          />
          <div>
            <h2 className="font-display text-base font-extrabold">
              {recommendation.title}
            </h2>
            <p className="mt-0.5 font-mono text-xs font-bold">
              {recommendation.detail}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          <Table className="min-w-[620px] border-0">
            <TableCaption className="sr-only">
              Ingredient stock, weekly usage, estimated days left, and reorder status.
            </TableCaption>
            <TableHeader>
              <TableRow className="bg-sand-deep">
                <TableHead scope="col" className="h-9 pl-4 font-mono text-[10px] font-bold uppercase">
                  Ingredient
                </TableHead>
                <TableHead scope="col" className="h-9 text-right font-mono text-[10px] font-bold uppercase">
                  On hand
                </TableHead>
                <TableHead scope="col" className="h-9 text-right font-mono text-[10px] font-bold uppercase">
                  Per week
                </TableHead>
                <TableHead scope="col" className="h-9 text-right font-mono text-[10px] font-bold uppercase">
                  Days left
                </TableHead>
                <TableHead scope="col" className="h-9 pr-4">
                  <span className="sr-only">Reorder status</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-nowrap py-2.5 pl-4 font-medium">
                    {item.ingredient}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-2.5 text-right font-mono text-xs font-bold text-muted-foreground">
                    {item.onHand}{item.unit && ` ${item.unit}`}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-2.5 text-right font-mono text-xs font-bold text-muted-foreground">
                    {item.perWeek}{item.unit && ` ${item.unit}`}
                  </TableCell>
                  <TableCell className="py-2.5 text-right font-mono text-xs font-bold">
                    {item.daysLeft}d
                  </TableCell>
                  <TableCell className="py-2.5 pr-4 text-right">
                    {item.reorder && (
                      <Badge className="font-mono font-bold">Reorder</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
