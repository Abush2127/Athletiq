"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Cell } from "recharts";
import { useTheme } from "next-themes";

interface Point {
  label: string;
  value: number;
  color?: string;
}

export function SimpleBarChart({ data, color = "#3976F6", height = 220, unit = "" }: { data: Point[]; color?: string; height?: number; unit?: string }) {
  const { resolvedTheme } = useTheme();
  const gridColor = resolvedTheme === "dark" ? "#1f2937" : "#e2e8f0";
  const textColor = resolvedTheme === "dark" ? "#94a3b8" : "#64748b";

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: textColor }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: textColor }} axisLine={false} tickLine={false} width={48} />
        <Tooltip
          cursor={{ fill: resolvedTheme === "dark" ? "#1a2436" : "#f1f5f9" }}
          contentStyle={{ borderRadius: 12, border: "1px solid " + gridColor, fontSize: 12, background: resolvedTheme === "dark" ? "#111827" : "#fff" }}
          formatter={(value) => [`${value}${unit}`, ""]}
        />
        <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={36}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.color ?? color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
