export interface Industry {
  code: string;
  name: string;
  children?: Industry[];
}

export interface CrowdingMetric {
  name: string;
  key: MetricKey;
  value: number;
  unit: string;
  percentile: number;
  history: { date: string; value: number }[];
  sparkline: number[];
}

export interface StockRankItem {
  name: string;
  code: string;
  change: number;
}

export interface StockRankPeriod {
  top: StockRankItem[];
  bottom: StockRankItem[];
}

export interface IndexOHLC {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface IndustryData {
  industry: Industry;
  updateDate: string;
  compositeScore: number;
  metrics: CrowdingMetric[];
  stockRanks: {
    d1: StockRankPeriod;
    d5: StockRankPeriod;
    d10: StockRankPeriod;
  };
  indexOHLC: IndexOHLC[];
}

export type MetricKey = 'turnoverRatio' | 'relativeTurnover' | 'newHighRatio' | 'aboveMA30' | 'marginSentiment';
