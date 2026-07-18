"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { useTheme } from "next-themes";

interface Point {
  label: string;
  value: number;
  compareValue?: number;
}

export function TrendLineChart({
  data,
  color = "#B7F34A",
  compareColor = "#94A3B8",
  height = 220,
  unit = "",
  compareLabel,
}: {
  data: Point[];
  color?: string;
  compareColor?: string;
  height?: number;
  unit?: string;
  compareLabel?: string;
}) {
  const { resolvedTheme } = useTheme();
  const gridColor = resolvedTheme === "dark" ? "#1f2937" : "#e2e8f0";
  const textColor = resolvedTheme === "dark" ? "#94a3b8" : "#64748b";

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: textColor }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: textColor }} axisLine={false} tickLine={false} width={48} domain={["auto", "auto"]} />
        <Tooltip
          contentStyle={{ borderRadius: 12, border: "1px solid " + gridColor, fontSize: 12, background: resolvedTheme === "dark" ? "#111827" : "#fff" }}
          formatter={(value) => [`${value}${unit}`, ""]}
        />
        {compareLabel && <Line type="monotone" dataKey="compareValue" stroke={compareColor} strokeWidth={2} strokeDasharray="4 4" dot={false} name={compareLabel} />}
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} dot={{ r: 3, fill: color, strokeWidth: 0 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
