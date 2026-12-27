import { useState } from 'react';

import { LineChart, type Line } from './line-chart';
import { Card, Choice, T } from './ui';

export type Graph = { id: string; label: string; unit: string; lines: Line[]; note?: string };

/** Two different days make a line. */
export const hasLine = (g: Graph) => new Set(g.lines.flatMap((l) => l.points.map((p) => p.day))).size > 1;

/** Several graphs about one subject, one at a time. Every graph needs a line. */
export function GraphCard({ title, graphs }: { title: string; graphs: Graph[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const shown = graphs.find((g) => g.id === picked) ?? graphs[0];
  return (
    <Card>
      <T size="heading">{title}</T>
      {graphs.length > 1 ? <Choice label="Show" options={graphs.map((g) => ({ value: g.id, label: g.label }))} value={shown.id} onChange={setPicked} /> : <T tone="quiet">{shown.label}</T>}
      <LineChart lines={shown.lines} unit={shown.unit} />
      {shown.note ? <T size="small" tone="quiet">{shown.note}</T> : null}
    </Card>
  );
}
