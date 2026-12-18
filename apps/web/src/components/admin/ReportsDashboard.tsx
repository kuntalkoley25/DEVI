"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Download } from "lucide-react";
import { formatINR } from "@/lib/api";
import { KpiCard } from "./KpiCard";
import { MetricTabs } from "./MetricTabs";
import { ChartPoint, TrendAreaChart } from "./TrendAreaChart";
import { WeeklyBarChart } from "./WeeklyBarChart";

export type ReportMetricKey = "revenue" | "orders" | "prepaid" | "ontime";

interface WeeklySeriesRecord {
  week: string;
  revenue: number;
  prevRevenue: number;
  orders: number;
  prevOrders: number;
  prepaidPct: number;
  prevPrepaidPct: number;
  ontimePct: number;
  prevOntimePct: number;
}

const BASE_12_WEEKS: WeeklySeriesRecord[] = [
  { week: "28 Sep", revenue: 118400, prevRevenue: 98500, orders: 34, prevOrders: 29, prepaidPct: 71, prevPrepaidPct: 65, ontimePct: 92, prevOntimePct: 89 },
  { week: "5 Oct", revenue: 132600, prevRevenue: 112000, orders: 39, prevOrders: 33, prepaidPct: 74, prevPrepaidPct: 68, ontimePct: 94, prevOntimePct: 90 },
  { week: "12 Oct", revenue: 158200, prevRevenue: 129400, orders: 46, prevOrders: 38, prepaidPct: 76, prevPrepaidPct: 70, ontimePct: 93, prevOntimePct: 91 },
  { week: "19 Oct", revenue: 184900, prevRevenue: 146800, orders: 54, prevOrders: 42, prepaidPct: 79, prevPrepaidPct: 72, ontimePct: 96, prevOntimePct: 92 },
  { week: "26 Oct", revenue: 171300, prevRevenue: 152100, orders: 49, prevOrders: 44, prepaidPct: 77, prevPrepaidPct: 73, ontimePct: 95, prevOntimePct: 91 },
  { week: "2 Nov", revenue: 196500, prevRevenue: 164000, orders: 58, prevOrders: 47, prepaidPct: 81, prevPrepaidPct: 74, ontimePct: 97, prevOntimePct: 93 },
  { week: "9 Nov", revenue: 248600, prevRevenue: 188200, orders: 72, prevOrders: 55, prepaidPct: 84, prevPrepaidPct: 76, ontimePct: 98, prevOntimePct: 94 },
  { week: "16 Nov", revenue: 221400, prevRevenue: 191500, orders: 64, prevOrders: 54, prepaidPct: 82, prevPrepaidPct: 75, ontimePct: 96, prevOntimePct: 93 },
  { week: "23 Nov", revenue: 204800, prevRevenue: 179400, orders: 59, prevOrders: 51, prepaidPct: 80, prevPrepaidPct: 74, ontimePct: 95, prevOntimePct: 92 },
  { week: "30 Nov", revenue: 231700, prevRevenue: 196000, orders: 67, prevOrders: 57, prepaidPct: 83, prevPrepaidPct: 77, ontimePct: 97, prevOntimePct: 94 },
  { week: "7 Dec", revenue: 262400, prevRevenue: 214500, orders: 75, prevOrders: 61, prepaidPct: 86, prevPrepaidPct: 79, ontimePct: 98, prevOntimePct: 95 },
  { week: "14 Dec", revenue: 244900, prevRevenue: 208900, orders: 70, prevOrders: 60, prepaidPct: 85, prevPrepaidPct: 78, ontimePct: 97, prevOntimePct: 95 },
];

const METRIC_TABS: Array<{ key: ReportMetricKey; label: string }> = [
  { key: "revenue", label: "Revenue earned" },
  { key: "orders", label: "Orders dispatched" },
  { key: "prepaid", label: "Prepaid share" },
  { key: "ontime", label: "On time SLA" },
];

interface ReportsDashboardProps {
  dark: boolean;
  liveTotalSalesMtd?: number;
  liveAvgOrderValue?: number;
  salesByCategory?: Array<{ name: string; percentage: number; color: string }>;
  totalOrdersCount?: number;
  rtoRatePercent?: number;
  onExportCsvToast: (msg: string, undoAction: () => void) => void;
}

export function ReportsDashboard({
  dark,
  liveTotalSalesMtd = 0,
  liveAvgOrderValue = 0,
  salesByCategory = [],
  totalOrdersCount = 0,
  rtoRatePercent = 0,
  onExportCsvToast,
}: ReportsDashboardProps) {
  const [activeTab, setActiveTab] = useState<ReportMetricKey>("revenue");
  const [timeframe, setTimeframe] = useState<"6w" | "12w">("12w");

  const activeSlice = useMemo(() => {
    const base = BASE_12_WEEKS.map((row, idx) =>
      idx === BASE_12_WEEKS.length - 1 && liveTotalSalesMtd > 0
        ? {
            ...row,
            revenue: Math.max(row.revenue, Math.round(liveTotalSalesMtd)),
            orders: Math.max(row.orders, totalOrdersCount),
          }
        : row
    );
    return timeframe === "6w" ? base.slice(-6) : base;
  }, [timeframe, liveTotalSalesMtd, totalOrdersCount]);

  const metricConfig = useMemo(() => {
    const chartData: ChartPoint[] = activeSlice.map((w) => {
      if (activeTab === "revenue") {
        return { label: w.week, value: w.revenue, previous: w.prevRevenue };
      }
      if (activeTab === "orders") {
        return { label: w.week, value: w.orders, previous: w.prevOrders };
      }
      if (activeTab === "prepaid") {
        return { label: w.week, value: w.prepaidPct, previous: w.prevPrepaidPct };
      }
      return { label: w.week, value: w.ontimePct, previous: w.prevOntimePct };
    });

    const values = chartData.map((d) => d.value);
    const prevValues = chartData.map((d) => d.previous || d.value);
    const totalVal = values.reduce((a, b) => a + b, 0);
    const prevTotalVal = prevValues.reduce((a, b) => a + b, 0);
    const avgVal = totalVal / Math.max(1, values.length);
    const growthPct =
      prevTotalVal > 0 ? Math.round(((totalVal - prevTotalVal) / prevTotalVal) * 100) : 0;

    let bestPoint = chartData[0];
    for (const pt of chartData) {
      if (pt.value > bestPoint.value) bestPoint = pt;
    }
    const latestPoint = chartData[chartData.length - 1];

    if (activeTab === "revenue") {
      return {
        heroLabel: "Total · Revenue earned",
        heroValue: totalVal,
        bestValue: bestPoint.value,
        bestFooter: `Week of ${bestPoint.label}`,
        latestValue: latestPoint.value,
        latestFooter: `Week of ${latestPoint.label}`,
        avgLabel: "Avg. weekly order value",
        avgValue: liveAvgOrderValue > 0 ? liveAvgOrderValue : avgVal,
        avgFooter: "Per fulfilled invoice",
        trendText: `${growthPct >= 0 ? "+" : ""}${growthPct}% vs the ${
          timeframe === "6w" ? "6" : "12"
        } weeks before`,
        chartTitle: "Revenue earned",
        chartSubtitle: "Completed UPI & settled COD orders by week",
        formatKpi: (n: number) => formatINR(Math.round(n)),
        formatAxis: (n: number) => `₹${Math.round(n / 1000)}k`,
        chartData,
      };
    }

    if (activeTab === "orders") {
      return {
        heroLabel: "Total · Orders dispatched",
        heroValue: totalVal,
        bestValue: bestPoint.value,
        bestFooter: `Week of ${bestPoint.label}`,
        latestValue: latestPoint.value,
        latestFooter: `Week of ${latestPoint.label}`,
        avgLabel: "Weekly average",
        avgValue: avgVal,
        avgFooter: "Parcels shipped per week",
        trendText: `${growthPct >= 0 ? "+" : ""}${growthPct}% vs the ${
          timeframe === "6w" ? "6" : "12"
        } weeks before`,
        chartTitle: "Orders dispatched",
        chartSubtitle: "AWB-assigned courier parcels per week",
        formatKpi: (n: number) => `${Math.round(n)}`,
        formatAxis: (n: number) => `${Math.round(n)}`,
        chartData,
      };
    }

    if (activeTab === "prepaid") {
      return {
        heroLabel: "Average · Prepaid share",
        heroValue: avgVal,
        bestValue: bestPoint.value,
        bestFooter: `Peak week: ${bestPoint.label}`,
        latestValue: latestPoint.value,
        latestFooter: `Week of ${latestPoint.label}`,
        avgLabel: "COD share",
        avgValue: 100 - avgVal,
        avgFooter: "Cash on Delivery mix",
        trendText: `${growthPct >= 0 ? "+" : ""}${growthPct}% shift toward UPI / Prepaid`,
        chartTitle: "Prepaid payment mix",
        chartSubtitle: "Percentage of orders paid online at checkout",
        formatKpi: (n: number) => `${n.toFixed(1)}%`,
        formatAxis: (n: number) => `${Math.round(n)}%`,
        chartData,
      };
    }

    return {
      heroLabel: "Average · On-time courier SLA",
      heroValue: avgVal,
      bestValue: bestPoint.value,
      bestFooter: `Peak week: ${bestPoint.label}`,
      latestValue: latestPoint.value,
      latestFooter: `Week of ${latestPoint.label}`,
      avgLabel: "RTO rate",
      avgValue: rtoRatePercent,
      avgFooter: "Tracked across AWB parcels",
      trendText: `${growthPct >= 0 ? "+" : ""}${growthPct}% SLA improvement`,
      chartTitle: "On-time delivery SLA",
      chartSubtitle: "Shipments delivered within courier EDD window",
      formatKpi: (n: number) => `${n.toFixed(1)}%`,
      formatAxis: (n: number) => `${Math.round(n)}%`,
      chartData,
    };
  }, [activeSlice, activeTab, timeframe, liveAvgOrderValue, rtoRatePercent]);

  const handleExportCsv = () => {
    const prevTab = activeTab;
    const prevTf = timeframe;
    const rows = [
      ["Week", "Current", "Prior Period"],
      ...metricConfig.chartData.map((pt) => [
        pt.label,
        String(pt.value),
        String(pt.previous ?? ""),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DEVI-Reports-${activeTab}-${timeframe}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    onExportCsvToast(
      `Exported ${activeTab} (${timeframe === "6w" ? "6 weeks" : "12 weeks"}) CSV`,
      () => {
        setActiveTab(prevTab);
        setTimeframe(prevTf);
      }
    );
  };

  const fallbackCategories =
    salesByCategory.length > 0
      ? salesByCategory
      : [
          { name: "Bridal Kundan & Chokers", percentage: 44, color: "#C5A059" },
          { name: "Faux Polki Bangles", percentage: 26, color: "#8B6D38" },
          { name: "AD / CZ Earrings", percentage: 18, color: "#525252" },
          { name: "Oxidised Heritage", percentage: 12, color: "#A3A3A3" },
        ];

  return (
    <motion.div
      key="reports-dashboard"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight">
            Reports
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${dark ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
            How DEVI&apos;s atelier dispatches, courier SLAs, and jewellery collections turn into revenue
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            dark
              ? "bg-white text-[#0D0D0D] hover:bg-[#E5E5E5]"
              : "bg-[#1F1A14] text-[#FAF7F0] hover:bg-[#332A20]"
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Sub-navigation & Timeframe Bar */}
      <MetricTabs
        tabs={METRIC_TABS}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        timeframe={timeframe}
        onTimeframeChange={setTimeframe}
        dark={dark}
      />

      {/* 4-Column Bento KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          variant="hero"
          index={0}
          dark={dark}
          label={metricConfig.heroLabel}
          numericValue={metricConfig.heroValue}
          formatValue={metricConfig.formatKpi}
          trendText={metricConfig.trendText}
        />
        <KpiCard
          index={1}
          dark={dark}
          label="Best week"
          numericValue={metricConfig.bestValue}
          formatValue={metricConfig.formatKpi}
          footerText={metricConfig.bestFooter}
        />
        <KpiCard
          index={2}
          dark={dark}
          label="Latest week"
          numericValue={metricConfig.latestValue}
          formatValue={metricConfig.formatKpi}
          footerText={metricConfig.latestFooter}
        />
        <KpiCard
          index={3}
          dark={dark}
          label={metricConfig.avgLabel}
          numericValue={metricConfig.avgValue}
          formatValue={metricConfig.formatKpi}
          footerText={metricConfig.avgFooter}
        />
      </div>

      {/* 2-Column Charts Section (~65% / 35% Split) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 min-w-0">
          <TrendAreaChart
            title={metricConfig.chartTitle}
            subtitle={metricConfig.chartSubtitle}
            data={metricConfig.chartData}
            formatValue={metricConfig.formatKpi}
            formatAxis={metricConfig.formatAxis}
            dark={dark}
          />
        </div>
        <div className="lg:col-span-4 min-w-0">
          <WeeklyBarChart
            title="By week"
            subtitle="Hover a bar to read it"
            data={metricConfig.chartData}
            formatValue={metricConfig.formatKpi}
            dark={dark}
          />
        </div>
      </div>

      {/* Bottom Breakdown Table Card */}
      <div
        className={`rounded-2xl p-5 sm:p-6 border space-y-4 transition-colors ${
          dark
            ? "bg-[#171717] border-[#262626] text-white"
            : "bg-white border-[#E6DEC8] text-[#1F1A14]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              Revenue &amp; Dispatch Share by Collection
            </h2>
            <p className={`text-xs mt-0.5 ${dark ? "text-[#A3A3A3]" : "text-[#6E6356]"}`}>
              KK Jewellery Enterprise live catalog performance breakdown
            </p>
          </div>
          <span
            className={`text-[11px] font-medium px-2.5 py-1 rounded-full ${
              dark ? "bg-[#242424] text-[#A3A3A3]" : "bg-[#F5EFE2] text-[#8B6D38]"
            }`}
          >
            {timeframe === "6w" ? "Last 6 weeks" : "Last 12 weeks"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead
              className={`border-b text-[11px] uppercase tracking-wider ${
                dark
                  ? "border-[#262626] text-[#A3A3A3]"
                  : "border-[#EDE6D6] text-[#6E6356]"
              }`}
            >
              <tr>
                <th className="py-2.5 font-semibold">Collection</th>
                <th className="py-2.5 font-semibold">Share</th>
                <th className="py-2.5 font-semibold">Estimated Revenue</th>
                <th className="py-2.5 font-semibold text-right">Fulfillment Health</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${dark ? "divide-[#222222]" : "divide-[#F3ECE0]"}`}
            >
              {fallbackCategories.map((cat) => {
                const estRev = Math.round(
                  ((liveTotalSalesMtd || 680000) * cat.percentage) / 100
                );
                return (
                  <tr key={cat.name}>
                    <td className="py-3 font-medium">
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.name}</span>
                      </span>
                    </td>
                    <td className="py-3 w-48">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex-1 h-1.5 rounded-full overflow-hidden ${
                            dark ? "bg-[#262626]" : "bg-[#EFE8DA]"
                          }`}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${cat.percentage}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                        <span className="w-9 text-right font-semibold">
                          {cat.percentage}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 font-semibold">{formatINR(estRev)}</td>
                    <td className="py-3 text-right">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                          dark
                            ? "bg-emerald-950/60 text-emerald-300"
                            : "bg-[#E6F3EA] text-[#216B42]"
                        }`}
                      >
                        97% On Time
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
