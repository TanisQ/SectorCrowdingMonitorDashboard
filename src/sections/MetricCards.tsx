import { useEffect, useRef } from 'react';
import { TrendingUp, Activity, BarChart3, Zap, LineChart } from 'lucide-react';
import type { CrowdingMetric, MetricKey } from '@/types';
import { getCrowdingLevel } from '@/data/crowdingData';

interface MetricCardsProps {
  metrics: CrowdingMetric[];
  selectedMetric: MetricKey;
  onSelectMetric: (key: MetricKey) => void;
}

const metricIcons: Record<MetricKey, typeof TrendingUp> = {
  turnoverRatio: BarChart3,
  relativeTurnover: Activity,
  newHighRatio: TrendingUp,
  aboveMA30: LineChart,
  marginSentiment: Zap,
};

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;
    const svg = svgRef.current;
    const w = svg.clientWidth || 120;
    const h = svg.clientHeight || 40;
    const padding = 2;

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    const points = data.map((v, i) => {
      const x = padding + (i / Math.max(data.length - 1, 1)) * (w - padding * 2);
      const y = padding + (1 - (v - min) / range) * (h - padding * 2);
      return `${x},${y}`;
    });

    const areaPath = `M${points[0]} L${points.slice(1).join(' L')} L${w - padding},${h} L${padding},${h} Z`;
    const linePath = `M${points[0]} L${points.slice(1).join(' L')}`;

    svg.innerHTML = `
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.3"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#sparkGrad)"/>
      <path d="${linePath}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${points[points.length - 1].split(',')[0]}" cy="${points[points.length - 1].split(',')[1]}" r="2.5" fill="${color}" stroke="white" stroke-width="1"/>
    `;
  }, [data, color]);

  return <svg ref={svgRef} style={{ width: '100%', height: 40 }} />;
}

export function MetricCards({ metrics, selectedMetric, onSelectMetric }: MetricCardsProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 10,
      }}
    >
      {metrics.map((metric) => {
        const Icon = metricIcons[metric.key];
        const level = getCrowdingLevel(metric.percentile);
        const isSelected = selectedMetric === metric.key;

        return (
          <div
            key={metric.key}
            onClick={() => onSelectMetric(metric.key)}
            className="card-glass"
            style={{
              padding: '12px 14px',
              cursor: 'pointer',
              position: 'relative',
              overflow: 'hidden',
              borderColor: isSelected ? '#3b82f6' : undefined,
              background: isSelected ? 'rgba(59, 130, 246, 0.06)' : undefined,
            }}
            onMouseEnter={(e) => {
              if (!isSelected) {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            {/* Selection indicator */}
            {isSelected && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: '#3b82f6',
                  borderRadius: '0 0 4px 4px',
                }}
              />
            )}

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Icon size={12} color="#64748b" />
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 500,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  {metric.name}
                </span>
              </div>
              <div
                style={{
                  padding: '2px 7px',
                  borderRadius: 4,
                  fontSize: 10,
                  fontWeight: 600,
                  fontFamily: "'JetBrains Mono', monospace",
                  background: `${level.color}15`,
                  color: level.color,
                }}
              >
                {metric.percentile}%
              </div>
            </div>

            {/* Value */}
            <div
              className="metric-value"
              style={{
                fontSize: 22,
                color: '#f1f5f9',
                lineHeight: 1.2,
                marginBottom: 2,
              }}
            >
              {metric.value}
              <span
                style={{
                  fontSize: 11,
                  color: '#64748b',
                  marginLeft: 3,
                  fontWeight: 400,
                }}
              >
                {metric.unit}
              </span>
            </div>

            {/* Percentile label */}
            <div
              style={{
                fontSize: 10,
                color: '#64748b',
                marginBottom: 8,
              }}
            >
              近一年{metric.percentile}%分位
            </div>

            {/* Sparkline */}
            <Sparkline data={metric.sparkline} color={level.color} />
          </div>
        );
      })}
    </div>
  );
}
