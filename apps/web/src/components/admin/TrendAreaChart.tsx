"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ChartPoint {
  label: string;
  value: number;
  previous?: number;
}

interface TrendAreaChartProps {
  title: string;
  subtitle: string;
  data: ChartPoint[];
  formatValue: (val: number) => string;
  formatAxis?: (val: number) => string;
  showComparison?: boolean;
  dark?: boolean;
}

export function TrendAreaChart({
  title,
  subtitle,
  data,
  formatValue,
  formatAxis,
  showComparison = true,
  dark = false,
}: TrendAreaChartProps) {
  const strokeMain = dark ? "#FFFFFF" : "#1F1A14";
  const strokeCompare = dark ? "#737373" : "#A69B8A";
  const gradColor = dark ? "#C5A059" : "#8B6D38";
  const gridColor = dark ? "#242424" : "#EDE6D6";
  const tickColor = dark ? "#A3A3A3" : "#6E6356";

  return (
    <div
      className={`rounded-2xl p-5 sm:p-6 border flex flex-col justify-between gap-4 transition-colors ${
        dark
          ? "bg-[#171717] border-[#262626] text-white"
          : "bg-white border-[#E6DEC8] text-[#1F1A14]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          <p className={`text-xs mt-0.5 ${dark ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
            {subtitle}
          </p>
        </div>

        {showComparison && (
          <div
            className={`flex items-center gap-4 text-[11px] ${
              dark ? "text-[#A3A3A3]" : "text-[#6E6356]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-0.5 rounded-full"
                style={{ backgroundColor: strokeMain }}
              />
              Current
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 border-t border-dashed"
                style={{ borderColor: strokeCompare }}
              />
              Prior period
            </span>
          </div>
        )}
      </div>

      <div className="h-64 w-full min-w-0 tabular-nums">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="deviAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={gradColor} stopOpacity={dark ? 0.28 : 0.18} />
                <stop offset="100%" stopColor={gradColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: tickColor, fontSize: 11 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: tickColor, fontSize: 11 }}
              tickFormatter={(v) => (formatAxis ? formatAxis(Number(v)) : formatValue(Number(v)))}
              width={54}
            />
            <Tooltip
              cursor={{ stroke: dark ? "#404040" : "#D6CCB6", strokeWidth: 1 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const current = payload.find((p) => p.dataKey === "value");
                const prev = payload.find((p) => p.dataKey === "previous");
                return (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs shadow-lg border tabular-nums ${
                      dark
                        ? "bg-[#111111] border-[#333333] text-white"
                        : "bg-[#1F1A14] border-[#3B3328] text-[#FAF7F0]"
                    }`}
                  >
                    <p className="font-semibold mb-1">{label}</p>
                    {current && (
                      <p className="flex items-center justify-between gap-4">
                        <span className="opacity-75">Current:</span>
                        <span className="font-bold text-[#E6C783]">
                          {formatValue(Number(current.value))}
                        </span>
                      </p>
                    )}
                    {prev && (
                      <p className="flex items-center justify-between gap-4 mt-0.5">
                        <span className="opacity-75">Prior:</span>
                        <span>{formatValue(Number(prev.value))}</span>
                      </p>
                    )}
                  </div>
                );
              }}
            />
            {showComparison && (
              <Area
                type="monotone"
                dataKey="previous"
                stroke={strokeCompare}
                strokeWidth={1.6}
                strokeDasharray="4 4"
                fill="none"
                dot={false}
                isAnimationActive
                animationDuration={500}
              />
            )}
            <Area
              type="monotone"
              dataKey="value"
              stroke={strokeMain}
              strokeWidth={2.2}
              fill="url(#deviAreaGrad)"
              activeDot={{ r: 5, fill: gradColor, stroke: strokeMain, strokeWidth: 2 }}
              isAnimationActive
              animationDuration={550}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
