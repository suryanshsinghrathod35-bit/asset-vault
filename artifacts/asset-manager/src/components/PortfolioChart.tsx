import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import type { Asset } from "@/lib/supabase";

const COLORS: Record<string, string> = {
  vehicle: "#3b82f6",
  electronics: "#a855f7",
  jewellery: "#eab308",
  land: "#22c55e",
};

const LABELS: Record<string, string> = {
  vehicle: "Vehicles",
  electronics: "Electronics",
  jewellery: "Jewellery",
  land: "Land",
};

function formatINR(value: number) {
  if (value >= 10_00_000) return `₹${(value / 10_00_000).toFixed(1)}L`;
  if (value >= 1_000) return `₹${(value / 1_000).toFixed(0)}K`;
  return `₹${value}`;
}

interface PortfolioChartProps {
  assets: Asset[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; payload: { category: string } }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-md text-xs">
      <p className="font-medium text-foreground">{LABELS[item.payload.category]}</p>
      <p className="text-muted-foreground">
        {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(item.value)}
      </p>
    </div>
  );
}

export default function PortfolioChart({ assets }: PortfolioChartProps) {
  const data = Object.keys(LABELS)
    .map((cat) => ({
      category: cat,
      name: LABELS[cat],
      value: assets.filter((a) => a.category === cat).reduce((s, a) => s + a.estimated_value, 0),
    }))
    .filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
        No data yet — add assets to see your portfolio breakdown
      </div>
    );
  }

  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <ResponsiveContainer width="100%" height={200} className="shrink-0 max-w-[220px]">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={85}
            paddingAngle={3}
            dataKey="value"
            strokeWidth={0}
          >
            {data.map((entry) => (
              <Cell key={entry.category} fill={COLORS[entry.category]} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
        </PieChart>
      </ResponsiveContainer>

      <div className="flex-1 w-full space-y-2.5">
        {data.map((d) => {
          const pct = total > 0 ? (d.value / total) * 100 : 0;
          return (
            <div key={d.category} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[d.category] }} />
                  <span className="font-medium text-foreground">{d.name}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span>{formatINR(d.value)}</span>
                  <span className="tabular-nums">{pct.toFixed(0)}%</span>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, background: COLORS[d.category] }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
