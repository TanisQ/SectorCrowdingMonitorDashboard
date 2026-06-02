import { TrendingUp, TrendingDown } from 'lucide-react';
import type { StockRankItem } from '@/types';

interface StockRankingProps {
  d1: { top: StockRankItem[]; bottom: StockRankItem[] };
  d5: { top: StockRankItem[]; bottom: StockRankItem[] };
  d10: { top: StockRankItem[]; bottom: StockRankItem[] };
}

function CompactStockRow({ item, idx, isTop }: { item: StockRankItem; idx: number; isTop: boolean }) {
  const isUp = item.change > 0;
  const color = isUp ? '#ef4444' : '#22c55e';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        padding: '2px 4px',
        borderRadius: 3,
        fontSize: 11,
      }}
    >
      {/* Rank badge */}
      <span
        style={{
          width: 14,
          textAlign: 'center',
          fontSize: 9,
          fontWeight: 700,
          fontFamily: "'JetBrains Mono', monospace",
          color: idx === 0 ? (isTop ? '#ef4444' : '#22c55e') : '#475569',
        }}
      >
        {idx + 1}
      </span>

      {/* Name */}
      <span
        style={{
          flex: 1,
          minWidth: 0,
          color: '#cbd5e1',
          fontWeight: 400,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {item.name}
      </span>

      {/* Change */}
      <span
        style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: 600,
          fontSize: 10,
          color,
          whiteSpace: 'nowrap',
        }}
      >
        {isUp ? '+' : ''}{item.change.toFixed(2)}%
      </span>
    </div>
  );
}

function RankColumn({
  title,
  period,
}: {
  title: string;
  period: { top: StockRankItem[]; bottom: StockRankItem[] };
}) {
  return (
    <div style={{ minWidth: 0, flex: 1 }}>
      {/* Period Header */}
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: '#94a3b8',
          padding: '4px 6px',
          borderBottom: '1px solid #1e293b',
          marginBottom: 4,
        }}
      >
        {title}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {/* Top gainers */}
        <div>
          <div
            style={{
              fontSize: 9,
              fontWeight: 600,
              color: '#ef4444',
              padding: '0 4px 2px',
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
            }}
          >
            <TrendingUp size={9} />
            涨幅TOP5
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {period.top.map((item, i) => (
              <CompactStockRow key={item.code} item={item} idx={i} isTop />
            ))}
          </div>
        </div>

        {/* Top losers */}
        <div>
          <div
            style={{
              fontSize: 9,
              fontWeight: 600,
              color: '#22c55e',
              padding: '0 4px 2px',
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
            }}
          >
            <TrendingDown size={9} />
            跌幅TOP5
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {period.bottom.map((item, i) => (
              <CompactStockRow key={item.code} item={item} idx={i} isTop={false} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StockRanking({ d1, d5, d10 }: StockRankingProps) {
  return (
    <div
      className="card-glass"
      style={{
        padding: '8px 12px',
        height: '100%',
        overflow: 'auto',
      }}
    >
      <div style={{ display: 'flex', gap: 16 }}>
        <RankColumn title="近1日" period={d1} />
        <div style={{ width: 1, background: '#1e293b', flexShrink: 0 }} />
        <RankColumn title="近5日" period={d5} />
        <div style={{ width: 1, background: '#1e293b', flexShrink: 0 }} />
        <RankColumn title="近10日" period={d10} />
      </div>
    </div>
  );
}
