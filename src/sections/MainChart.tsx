import { useEffect, useRef, useState, useMemo } from 'react';
import * as echarts from 'echarts';
import type { CrowdingMetric, IndexOHLC } from '@/types';
import { getCrowdingLevel } from '@/data/crowdingData';

type TimeRange = '1M' | '3M' | '6M' | '1Y';

interface MainChartProps {
  metric: CrowdingMetric;
  indexOHLC: IndexOHLC[];
}

const timeRangeMap: Record<TimeRange, number> = {
  '1M': 22,
  '3M': 66,
  '6M': 132,
  '1Y': 252,
};

// Format Y-axis values with appropriate precision
function formatAxisValue(value: number): string {
  const absVal = Math.abs(value);
  if (absVal >= 1000) return value.toFixed(0);
  if (absVal >= 100) return value.toFixed(1);
  if (absVal >= 10) return value.toFixed(2);
  if (absVal >= 1) return value.toFixed(3);
  return value.toFixed(4);
}

export function MainChart({ metric, indexOHLC }: MainChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>('1Y');

  const level = useMemo(() => getCrowdingLevel(metric.percentile), [metric.percentile]);

  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current, undefined, { renderer: 'canvas' });
    }

    const days = timeRangeMap[timeRange];

    // Take MOST RECENT days from DESC-ordered data, then sort ASC for chart
    const historyData = [...metric.history.slice(0, days)].sort((a, b) => a.date.localeCompare(b.date));
    const ohlcData = [...indexOHLC.slice(0, days)].sort((a, b) => a.date.localeCompare(b.date));

    // Align data: only keep dates that exist in both series
    const metricDates = new Set(historyData.map((d) => d.date));
    const alignedOHLC = ohlcData.filter((d) => metricDates.has(d.date));
    const alignedMetric = historyData.filter((d) => alignedOHLC.some((o) => o.date === d.date));

    if (alignedMetric.length === 0 || alignedOHLC.length === 0) return;

    const metricValues = alignedMetric.map((d) => d.value);
    const metricMin = Math.min(...metricValues);
    const metricMax = Math.max(...metricValues);
    const metricRange = metricMax - metricMin;
    const metricMean = metricValues.reduce((a, b) => a + b, 0) / metricValues.length;

    const allOHLC = alignedOHLC.flatMap((d) => [d.open, d.high, d.low, d.close]);
    const ohlcMin = Math.min(...allOHLC);
    const ohlcMax = Math.max(...allOHLC);

    // Y-axis bounds
    const metricYMin = Math.max(0, metricMin - metricRange * 0.08);
    const metricYMax = metricMax + metricRange * 0.08;
    const ohlcYMin = ohlcMin * 0.98;
    const ohlcYMax = ohlcMax * 1.02;

    // Date formatter
    const fmtDate = (v: string) => {
      const s = String(v);
      if (s.length === 8) return `${parseInt(s.slice(4, 6))}/${parseInt(s.slice(6, 8))}`;
      const d = new Date(s);
      return isNaN(d.getTime()) ? s : `${d.getMonth() + 1}/${d.getDate()}`;
    };

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      animation: true,
      animationDuration: 300,
      grid: {
        top: 40,
        right: 75,
        bottom: 40,
        left: 65,
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'cross',
          crossStyle: { color: '#64748b' },
          lineStyle: { color: '#334155', type: 'dashed' },
        },
        backgroundColor: '#1a2236',
        borderColor: '#334155',
        borderWidth: 1,
        textStyle: { color: '#f1f5f9', fontSize: 12, fontFamily: 'Inter, sans-serif' },
        formatter: (params: any) => {
          const pArr = Array.isArray(params) ? params : [params];
          const date = pArr[0]?.axisValue || '';
          let html = `<div style="font-size:11px;color:#94a3b8;margin-bottom:6px">${date}</div>`;

          // Metric value
          const metricParam = pArr.find((p: any) => p.seriesType === 'line');
          if (metricParam) {
            html += `<div style="display:flex;align-items:center;gap:6px">`;
            html += `<span style="width:8px;height:8px;border-radius:50%;background:${level.color}"></span>`;
            html += `<span style="font-size:12px">${metricParam.seriesName}: <strong>${Number(metricParam.value).toFixed(2)}</strong></span>`;
            html += `</div>`;
          }

          // OHLC
          const ohlcParam = pArr.find((p: any) => p.seriesType === 'candlestick');
          if (ohlcParam && ohlcParam.data) {
            const d = ohlcParam.data;
            html += `<div style="margin-top:6px;padding-top:6px;border-top:1px solid #334155">`;
            html += `<div style="font-size:11px;color:#06b6d4;font-weight:600;margin-bottom:3px">行业指数 K线</div>`;
            html += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;font-size:11px">`;
            html += `<span>开: <strong style="color:#f1f5f9">${d[1]}</strong></span>`;
            html += `<span>高: <strong style="color:#ef4444">${d[4]}</strong></span>`;
            html += `<span>低: <strong style="color:#22c55e">${d[3]}</strong></span>`;
            html += `<span>收: <strong style="color:#f1f5f9">${d[2]}</strong></span>`;
            html += `</div></div>`;
          }

          return html;
        },
      },
      legend: {
        data: [metric.name, '行业指数(K线)'],
        top: 8,
        right: 60,
        textStyle: { color: '#94a3b8', fontSize: 11 },
        itemWidth: 14,
        itemHeight: 8,
      },
      xAxis: {
        type: 'category',
        data: alignedMetric.map((d) => d.date),
        axisLine: { lineStyle: { color: '#1e293b' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#64748b',
          fontSize: 10,
          formatter: fmtDate,
          interval: Math.floor(alignedMetric.length / 8),
        },
      },
      yAxis: [
        {
          type: 'value',
          name: metric.name,
          min: metricYMin,
          max: metricYMax,
          nameTextStyle: { color: '#64748b', fontSize: 10, padding: [0, 0, 0, -35] },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: '#1e293b', type: 'dashed' } },
          axisLabel: {
            color: '#64748b',
            fontSize: 10,
            fontFamily: "'JetBrains Mono', monospace",
            formatter: formatAxisValue,
          },
        },
        {
          type: 'log',
          name: '行业指数',
          min: ohlcYMin,
          max: ohlcYMax,
          logBase: 10,
          nameTextStyle: { color: '#64748b', fontSize: 10, padding: [0, -40, 0, 0] },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: {
            color: '#64748b',
            fontSize: 10,
            fontFamily: "'JetBrains Mono', monospace",
            formatter: formatAxisValue,
          },
        },
      ],
      series: [
        {
          name: metric.name,
          type: 'line',
          yAxisIndex: 0,
          data: alignedMetric.map((d) => d.value),
          smooth: 0.3,
          symbol: 'none',
          lineStyle: { width: 2.5, color: level.color },
          areaStyle: {
            color: new (echarts as any).graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: level.color + '30' },
              { offset: 1, color: level.color + '00' },
            ]),
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#64748b', type: 'dashed', width: 1 },
            data: [{ yAxis: metricMean, label: { formatter: '均值: {c}', position: 'insideEndTop', color: '#64748b', fontSize: 9 } }],
          },
        },
        {
          name: '行业指数(K线)',
          type: 'candlestick',
          yAxisIndex: 1,
          data: alignedOHLC.map((d) => [d.open, d.close, d.low, d.high]),
          itemStyle: {
            color: '#ef4444',
            color0: '#22c55e',
            borderColor: '#ef4444',
            borderColor0: '#22c55e',
          },
          barWidth: '45%',
        },
      ],
      dataZoom: [{ type: 'inside', start: 0, end: 100 }],
    };

    chartInstance.current.setOption(option, true);

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [metric, indexOHLC, timeRange]);

  const ranges: { key: TimeRange; label: string }[] = [
    { key: '1M', label: '1个月' },
    { key: '3M', label: '3个月' },
    { key: '6M', label: '6个月' },
    { key: '1Y', label: '1年' },
  ];

  return (
    <div className="card-glass" style={{ padding: 14, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: '#f1f5f9', margin: 0 }}>
            {metric.name}历史趋势
          </h3>
          <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 600, background: `${level.color}15`, color: level.color }}>
            当前{metric.percentile}%分位
          </span>
        </div>
        <div style={{ display: 'flex', gap: 2 }}>
          {ranges.map((r) => (
            <button
              key={r.key}
              onClick={() => setTimeRange(r.key)}
              style={{
                padding: '3px 10px', borderRadius: 4, border: 'none', fontSize: 11, fontWeight: 500, cursor: 'pointer',
                fontFamily: 'Inter, sans-serif', background: timeRange === r.key ? '#3b82f6' : 'transparent',
                color: timeRange === r.key ? 'white' : '#64748b', transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => { if (timeRange !== r.key) { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#94a3b8'; }}}
              onMouseLeave={(e) => { if (timeRange !== r.key) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748b'; }}}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart - fills remaining height */}
      <div ref={chartRef} style={{ flex: 1, minHeight: 0 }} />
    </div>
  );
}
