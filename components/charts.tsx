"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type FunnelPoint = { stage: string; count: number; conversion: number };
type TrendPoint = { label: string; sent: number; replyRate: number; winRate: number };
type CountryPoint = { country: string; value: number; sent: number };

export function FunnelChart({ data }: { data: FunnelPoint[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>Funnel</CardTitle></CardHeader>
      <CardContent className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
            <XAxis dataKey="stage" />
            <YAxis />
            <Tooltip formatter={(value, name, item) => name === "count" ? [value, `${item.payload.stage} (${(item.payload.conversion * 100).toFixed(1)}%)`] : value} />
            <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function TrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>Trend</CardTitle></CardHeader>
      <CardContent className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
            <XAxis dataKey="label" />
            <YAxis yAxisId="left" />
            <YAxis yAxisId="right" orientation="right" tickFormatter={(value: number) => `${(value * 100).toFixed(0)}%`} />
            <Tooltip formatter={(value, name) => typeof value === "number" && name !== "sent" ? `${(value * 100).toFixed(1)}%` : value} />
            <Legend />
            <Bar yAxisId="left" dataKey="sent" fill="hsl(var(--muted-foreground))" />
            <Line yAxisId="right" type="monotone" dataKey="replyRate" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            <Line yAxisId="right" type="monotone" dataKey="winRate" stroke="hsl(var(--secondary-foreground))" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function RankedBarChart({ title, data }: { title: string; data: CountryPoint[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="h-[520px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 80 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
            <XAxis type="number" />
            <YAxis type="category" dataKey="country" width={110} />
            <Tooltip />
            <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
