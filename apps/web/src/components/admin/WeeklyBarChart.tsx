"use client";

import React, { useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartPoint } from "./TrendAreaChart";

interface WeeklyBarChartProps {
  title?: string;
  subtitle?: string;
  data: ChartPoint[];
  formatValue: (val: number) => string;
  dark?: boolean;
}

export function WeeklyBarChart({
  title = "By week",
  subtitle = "Hover a bar to read it",
  data,
  formatValue,
  dark = false,
}: WeeklyBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const highlightIdx = hoveredIdx !== null ? hoveredIdx : Math.max(0, data.length - 1);

  const mutedBar = dark ? "#404040" : "#B5AA99";
  const activeBar = dark ? "#FFFFFF" : "#1F1A14";
  const tickColor = dark ? "#A3A3A3" : "#6E6356";

  return (
    <div
      className={`rounded-2xl p-5 sm:p-6 border flex flex-col justify-between gap-4 transition-colors ${
        dark
          ? "bg-[#171717] border-[#262626] text-white"
          : "bg-white border-[#E6DEC8] text-[#1F1A14]"
      }`}
    >
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        <p className={`text-xs mt-0.5 ${dark ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
          {subtitle}
        </p>
      </div>

      <div className="h-64 w-full min-w-0 tabular-nums">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, left: -20, bottom: 0 }}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: tickColor, fontSize: 10 }}
              interval="preserveStartEnd"
              dy={8}
            />
            <YAxis axisLine={false} tickLine={false} tick={false} width={22} />
            <Tooltip
              cursor={{ fill: dark ? "rgba(255,255,255,0.04)" : "rgba(139,109,56,0.06)" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs shadow-lg border tabular-nums ${
                      dark
                        ? "bg-[#111111] border-[#333333] text-white"
                        : "bg-[#1F1A14] border-[#3B3328] text-[#FAF7F0]"
                    }`}
                  >
                    <p className="opacity-75 text-[11px]">{label}</p>
                    <p className="font-bold text-[#E6C783]">
                      {formatValue(Number(payload[0].value))}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="value"
              radius={[6, 6, 0, 0]}
              isAnimationActive
              animationDuration={500}
              onMouseEnter={(_d, index) => setHoveredIdx(index)}
            >
              {data.map((_, idx) => (
                <Cell
                  key={`bar-${idx}`}
                  fill={idx === highlightIdx ? activeBar : mutedBar}
                  className="transition-colors duration-150 cursor-pointer"
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
