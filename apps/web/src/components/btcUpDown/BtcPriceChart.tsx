import { useEffect, useRef } from "react";
import {
  BaselineSeries,
  ColorType,
  LineStyle,
  createChart,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { BtcPoint } from "../../api";

export function BtcPriceChart({
  history,
  latestPoint,
  priceToBeat,
}: {
  history: BtcPoint[];
  latestPoint: BtcPoint | null;
  priceToBeat: number | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const seriesRef = useRef<ISeriesApi<"Baseline"> | null>(null);
  const strikeLineRef = useRef<IPriceLine | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: "#13171c" },
        textColor: "#8b949e",
      },
      grid: {
        vertLines: { color: "#1b2028" },
        horzLines: { color: "#1b2028" },
      },
      rightPriceScale: { borderColor: "#1f242b" },
      timeScale: {
        borderColor: "#1f242b",
        timeVisible: true,
        secondsVisible: true,
      },
    });

    const series = chart.addSeries(BaselineSeries, {
      baseValue: { type: "price", price: priceToBeat ?? 0 },
      topLineColor: "#3fcf8e",
      topFillColor1: "rgba(63, 207, 142, 0.28)",
      topFillColor2: "rgba(63, 207, 142, 0.02)",
      bottomLineColor: "#ff6b54",
      bottomFillColor1: "rgba(255, 107, 84, 0.02)",
      bottomFillColor2: "rgba(255, 107, 84, 0.28)",
      lineWidth: 2,
    });

    seriesRef.current = series;

    const observer = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth });
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      seriesRef.current = null;
      strikeLineRef.current = null;
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series || history.length === 0) return;
    series.setData(
      history.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
    );
  }, [history]);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series || priceToBeat === null) return;

    series.applyOptions({ baseValue: { type: "price", price: priceToBeat } });

    if (strikeLineRef.current) series.removePriceLine(strikeLineRef.current);
    strikeLineRef.current = series.createPriceLine({
      price: priceToBeat,
      color: "#6b7280",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "Price to Beat",
    });
  }, [priceToBeat]);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series || !latestPoint) return;
    series.update({
      time: latestPoint.time as UTCTimestamp,
      value: latestPoint.value,
    });
  }, [latestPoint]);

  return (
    <div className="overflow-hidden rounded-xl border border-[#1f242b] bg-[#13171c] p-3">
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
