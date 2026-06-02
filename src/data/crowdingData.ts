import type { Industry, IndustryData } from '@/types';
import { level2ToParent } from './industries';
import crowdingJson from './crowding_data.json';

const rawData = crowdingJson as Record<string, {
  industryCode: string;
  industryName: string;
  updateDate: string;
  compositeScore: number;
  metrics: Array<{
    name: string;
    key: string;
    value: number;
    unit: string;
    percentile: number;
    history: Array<{ date: string; value: number }>;
    sparkline: number[];
  }>;
  stockRanks: {
    d1: { top: Array<{ name: string; code: string; change: number }>; bottom: Array<{ name: string; code: string; change: number }> };
    d5: { top: Array<{ name: string; code: string; change: number }>; bottom: Array<{ name: string; code: string; change: number }> };
    d10: { top: Array<{ name: string; code: string; change: number }>; bottom: Array<{ name: string; code: string; change: number }> };
  };
  indexOHLC: Array<{ date: string; open: number; high: number; low: number; close: number }>;
}>;

const parsedData: Record<string, IndustryData> = {};

for (const [code, data] of Object.entries(rawData)) {
  parsedData[code] = {
    industry: { code: data.industryCode, name: data.industryName },
    updateDate: data.updateDate,
    compositeScore: data.compositeScore,
    metrics: data.metrics.map((m) => ({
      name: m.name,
      key: m.key as 'turnoverRatio' | 'relativeTurnover' | 'newHighRatio' | 'aboveMA30' | 'marginSentiment',
      value: m.value,
      unit: m.unit,
      percentile: m.percentile,
      history: m.history,
      sparkline: m.sparkline,
    })),
    stockRanks: data.stockRanks,
    indexOHLC: data.indexOHLC,
  };
}

export function getIndustryData(industry: Industry): IndustryData {
  // Try to get the industry's own data first (works for both L1 and L2)
  const data = parsedData[industry.code];
  if (data) {
    return { ...data, industry };
  }

  // Fallback: try parent L1 for L2 industries
  const parentCode = level2ToParent[industry.code];
  if (parentCode) {
    const parentData = parsedData[parentCode];
    if (parentData) {
      return { ...parentData, industry };
    }
  }

  // Ultimate fallback
  const emptyRanks = { top: [], bottom: [] };
  return {
    industry,
    updateDate: '-',
    compositeScore: 50,
    metrics: [
      { name: '成交额占比', key: 'turnoverRatio', value: 0, unit: '%', percentile: 50, history: [], sparkline: [] },
      { name: '相对换手率', key: 'relativeTurnover', value: 0, unit: 'x', percentile: 50, history: [], sparkline: [] },
      { name: '新高个股占比', key: 'newHighRatio', value: 0, unit: '%', percentile: 50, history: [], sparkline: [] },
      { name: '站上MA30占比', key: 'aboveMA30', value: 0, unit: '%', percentile: 50, history: [], sparkline: [] },
      { name: '融资情绪', key: 'marginSentiment', value: 0, unit: '%', percentile: 50, history: [], sparkline: [] },
    ],
    stockRanks: { d1: emptyRanks, d5: emptyRanks, d10: emptyRanks },
    indexOHLC: [],
  };
}

export function getCrowdingLevel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: '极度拥挤', color: '#dc2626' };
  if (score >= 60) return { label: '较为拥挤', color: '#f59e0b' };
  if (score >= 30) return { label: '正常区间', color: '#3b82f6' };
  return { label: '冷清无人问津', color: '#22c55e' };
}
