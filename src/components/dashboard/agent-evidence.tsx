"use client";

import { Bar, BarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { HarnessAnswer } from "@/lib/harness/contract";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
  Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shared-kit/controls";

function SourceRows({ source, rows }: HarnessAnswer["analysis"]["dataUsed"][number]) {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  if (!rows.length) return <p className="text-sm">No rows returned for this source.</p>;
  return (
    <div role="region" aria-label={source} tabIndex={0} className="max-h-64 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2">
      <Table>
        <TableCaption>{source} · {rows.length} {rows.length === 1 ? "row" : "rows"}</TableCaption>
        <TableHeader><TableRow>{columns.map((column) => <TableHead key={column} scope="col" className="px-3 text-xs [overflow-wrap:anywhere]">{column}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((row, index) => (
          <TableRow key={index}>{columns.map((column) => <TableCell key={column} className="max-w-64 p-3 text-xs [overflow-wrap:anywhere]">{row[column] == null ? "—" : String(row[column])}</TableCell>)}</TableRow>
        ))}</TableBody>
      </Table>
    </div>
  );
}

export function AnswerChart({ chart }: { chart: NonNullable<HarnessAnswer["analysis"]["chart"]> }) {
  const Chart = chart.kind === "bar" ? BarChart : LineChart;
  return (
    <figure className="grid min-w-0 gap-2" aria-label={chart.title}>
      <figcaption className="text-sm font-bold">{chart.title}</figcaption>
      <p className="text-xs">{chart.xLabel} · {chart.yLabel}</p>
      <div className="h-48 min-w-0" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <Chart data={chart.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <XAxis dataKey="label" tick={false} axisLine={{ stroke: "var(--border)", strokeWidth: 2 }} />
            <YAxis width={45} tick={{ fontSize: 12, fill: "var(--foreground)" }} />
            <Tooltip contentStyle={{ border: "2px solid var(--border)", background: "var(--secondary-background)", boxShadow: "var(--shadow)" }} />
            {chart.kind === "bar"
              ? <Bar dataKey="value" name={chart.yLabel} fill="var(--blue)" stroke="var(--border)" strokeWidth={2} isAnimationActive={false} />
              : <Line dataKey="value" name={chart.yLabel} stroke="var(--border)" strokeWidth={2} dot={{ fill: "var(--blue)", stroke: "var(--border)" }} isAnimationActive={false} />}
          </Chart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function AgentEvidence({ answer }: { answer: HarnessAnswer }) {
  const { analysis } = answer;
  const chart = analysis.chart;
  return (
    <Accordion className="mt-2 min-w-0 border-t-2 border-border">
      <AccordionItem className="min-w-0 rounded-none border-0 shadow-none">
        <AccordionTrigger className="min-h-12 justify-start gap-3 border-0 bg-transparent px-0 py-2 text-sm font-bold text-foreground [&>svg]:ml-auto [&>svg]:size-4">
          Activity trail <span className="font-mono text-xs font-normal">{analysis.dataUsed.length} sources</span>
        </AccordionTrigger>
        <AccordionContent className="grid min-w-0 gap-4 p-0 pb-3">
          <p className="text-xs">Answer received · <time dateTime={answer.generatedAt}>{new Date(answer.generatedAt).toLocaleString()}</time></p>
          <p className="text-sm">The service returned these inputs with the answer. No shop records were changed.</p>
          {chart && <SourceRows source={chart.title} rows={chart.points.map(({ label, value }) => ({ [chart.xLabel]: label, [chart.yLabel]: value }))} />}
          {analysis.dataUsed.map((source, index) => (
            <section key={`${source.source}:${index}`} className="grid min-w-0 gap-2">
              <h3 className="text-sm font-bold [overflow-wrap:anywhere]">{source.source}</h3>
              <SourceRows {...source} />
            </section>
          ))}
          {!analysis.dataUsed.length && <p className="text-sm">No source rows were returned.</p>}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
