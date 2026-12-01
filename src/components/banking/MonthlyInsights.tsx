import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { getAccountSummary } from "@/api/accounts";
import { ApiError } from "@/api/client";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AccountSummary, LedgerReason } from "@/types/banking";

interface MonthlyInsightsProps {
  accountNumber: string;
}

type View = "spending" | "balance";

const chartConfig = {
  moneyOut: { label: "Spent", color: "var(--danger)" },
  moneyIn: { label: "Received", color: "var(--success)" },
  balance: { label: "Balance", color: "var(--accent)" },
} satisfies ChartConfig;

const REASON_LABEL: Record<LedgerReason, string> = {
  TRANSFER_OUT: "Transfers sent",
  TRANSFER_IN: "Transfers received",
  DEPOSIT: "Card top-ups",
  ADJUSTMENT: "Bank adjustments",
  REFUND: "Refunds",
};

/** "2026-12" ± n months */
function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function dayLabel(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "+$5.00" / "−$5.00", but a plain "$0.00" for zero. */
function signed(amount: number, sign: "+" | "−"): string {
  return amount === 0 ? formatCurrency(0) : `${sign}${formatCurrency(amount)}`;
}

function TooltipRow({ name, value }: { name: keyof typeof chartConfig; value: number }) {
  return (
    <div className="flex w-full items-center gap-2">
      <span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: chartConfig[name].color }} />
      <span className="text-muted-foreground">{chartConfig[name].label}</span>
      <span className="ml-auto font-mono font-medium tabular-nums text-foreground">{formatCurrency(value)}</span>
    </div>
  );
}

/** How this month's spending compares with last month's. Lower spending is good, so it's green. */
function SpendingChange({ now, before }: { now: number; before: number }) {
  if (before <= 0) {
    return null; // nothing to compare with
  }
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) {
    return <p className="mt-0.5 text-xs text-muted-foreground">Same as last month</p>;
  }
  const lower = pct < 0;
  const Icon = lower ? TrendingDown : TrendingUp;
  return (
    <p className={cn("mt-0.5 flex items-center gap-1 text-xs", lower ? "text-success" : "text-danger")}>
      <Icon size={12} /> {Math.abs(pct)}% {lower ? "less" : "more"} than last month
    </p>
  );
}

export function MonthlyInsights({ accountNumber }: MonthlyInsightsProps) {
  const [month, setMonth] = useState<string | null>(null); // null = this month (decided by the server)
  const [currentMonth, setCurrentMonth] = useState<string | null>(null);
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("spending");

  useEffect(() => {
    let cancelled = false;
    setError(null);
    getAccountSummary(accountNumber, month ?? undefined)
      .then((s) => {
        if (cancelled) return;
        setSummary(s);
        if (month === null) setCurrentMonth(s.month);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Couldn't load this month's summary.");
      });
    return () => {
      cancelled = true;
    };
  }, [accountNumber, month]);

  const shown = summary?.month ?? month ?? currentMonth;
  const isCurrent = !!shown && shown === currentMonth;
  const spentAnything = (summary?.moneyOut ?? 0) > 0;
  // The whole month on the axis: days still to come are empty, so early in the month a bar isn't stretched wide
  const chartDays = useMemo(() => {
    if (!summary) return [];
    const [y, m] = summary.month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const known = new Map(summary.days.map((d) => [d.date, d]));
    return Array.from({ length: daysInMonth }, (_, i) => {
      const date = `${summary.month}-${String(i + 1).padStart(2, "0")}`;
      const d = known.get(date);
      return { date, moneyIn: d?.moneyIn ?? null, moneyOut: d?.moneyOut ?? null, balance: d?.balance ?? null };
    });
  }, [summary]);
  // With one or two days so far a line can't be drawn: show those days as dots
  const fewBalancePoints = chartDays.filter((d) => d.balance !== null).length <= 2;
  // Labels on the 1st and every 5th day
  const ticks = useMemo(
    () => chartDays.filter((_, i) => i === 0 || (i + 1) % 5 === 0).map((d) => d.date),
    [chartDays]
  );

  function go(by: number) {
    if (!shown) return;
    const next = shiftMonth(shown, by);
    setSummary(null);
    setMonth(next === currentMonth ? null : next);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle>{isCurrent || !shown ? "This month" : monthLabel(shown)}</CardTitle>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => go(-1)} disabled={!shown} aria-label="Previous month">
            <ChevronLeft size={16} />
          </Button>
          <span className="min-w-28 text-center text-xs text-muted-foreground">{shown ? monthLabel(shown) : ""}</span>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => go(1)} disabled={!shown || isCurrent} aria-label="Next month">
            <ChevronRight size={16} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 pt-0">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {!summary && !error && <Skeleton className="h-64 w-full rounded-2xl" />}

        {summary && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Money in</p>
                <p className={cn("text-lg font-semibold tabular-nums", summary.moneyIn > 0 && "text-success")}>{signed(summary.moneyIn, "+")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Money out</p>
                <p className="text-lg font-semibold tabular-nums">{signed(summary.moneyOut, "−")}</p>
                <SpendingChange now={summary.moneyOut} before={summary.previousMonth.moneyOut} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Net</p>
                <p className={cn("text-lg font-semibold tabular-nums", summary.net < 0 && "text-danger")}>
                  {signed(Math.abs(summary.net), summary.net >= 0 ? "+" : "−")}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex gap-1 self-start rounded-full bg-muted p-1" role="tablist">
                {(["spending", "balance"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      view === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {v === "spending" ? "Daily spending" : "Balance"}
                  </button>
                ))}
              </div>

              {view === "spending" ? (
                spentAnything ? (
                  <ChartContainer config={chartConfig} className="aspect-auto h-44 w-full">
                    <BarChart data={chartDays} margin={{ left: 0, right: 0, top: 8 }}>
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="date"
                        ticks={ticks}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                        tickFormatter={(d: string) => String(Number(d.slice(8)))}
                      />
                      <YAxis hide />
                      <ChartTooltip
                        cursor={false}
                        content={
                          <ChartTooltipContent
                            labelFormatter={(_, payload) => dayLabel(String(payload?.[0]?.payload?.date ?? ""))}
                            formatter={(value, name) => (
                              <TooltipRow name={name as keyof typeof chartConfig} value={Number(value)} />
                            )}
                          />
                        }
                      />
                      <Bar dataKey="moneyOut" fill="var(--color-moneyOut)" radius={[4, 4, 0, 0]} maxBarSize={14} />
                    </BarChart>
                  </ChartContainer>
                ) : (
                  <p className="flex h-44 items-center justify-center rounded-2xl bg-muted/40 text-sm text-muted-foreground">
                    No spending {isCurrent ? "yet this month" : "in this month"}.
                  </p>
                )
              ) : (
                <ChartContainer config={chartConfig} className="aspect-auto h-44 w-full">
                  <AreaChart data={chartDays} margin={{ left: 0, right: 0, top: 12 }}>
                    <defs>
                      <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-balance)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--color-balance)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="date"
                      ticks={ticks}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      padding={{ left: 10, right: 10 }}
                      tickFormatter={(d: string) => String(Number(d.slice(8)))}
                    />
                    <YAxis hide domain={[0, "auto"]} />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => dayLabel(String(payload?.[0]?.payload?.date ?? ""))}
                          formatter={(value, name) => (
                            <TooltipRow name={name as keyof typeof chartConfig} value={Number(value)} />
                          )}
                        />
                      }
                    />
                    <Area
                      dataKey="balance"
                      type="stepAfter"
                      stroke="var(--color-balance)"
                      strokeWidth={2}
                      fill="url(#balanceFill)"
                      dot={fewBalancePoints ? { r: 4, fill: "var(--color-balance)", strokeWidth: 0 } : false}
                    />
                  </AreaChart>
                </ChartContainer>
              )}
            </div>

            {summary.breakdown.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium text-muted-foreground">Where it came from and went</p>
                <ul className="flex flex-col gap-2">
                  {summary.breakdown.map((b) => (
                    <li key={`${b.reason}-${b.direction}`} className="flex items-center justify-between text-sm">
                      <span>
                        {REASON_LABEL[b.reason]}
                        <span className="ml-1.5 text-xs text-muted-foreground">×{b.count}</span>
                      </span>
                      <span
                        className={cn(
                          "font-medium tabular-nums",
                          b.direction === "CREDIT" ? "text-success" : "text-foreground"
                        )}
                      >
                        {signed(b.total, b.direction === "CREDIT" ? "+" : "−")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
