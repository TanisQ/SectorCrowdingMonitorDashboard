import { Activity, RefreshCw } from 'lucide-react';
import { getCrowdingLevel } from '@/data/crowdingData';

interface HeaderProps {
  industryName: string;
  updateDate: string;
  compositeScore: number;
  onRefresh: () => void;
}

export function Header({ industryName, updateDate, compositeScore, onRefresh }: HeaderProps) {
  const level = getCrowdingLevel(compositeScore);
  const circumference = 2 * Math.PI * 22;
  const offset = circumference - (compositeScore / 100) * circumference;

  return (
    <header
      style={{
        height: 56,
        background: '#0f1520',
        borderBottom: '1px solid #1e293b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        flexShrink: 0,
      }}
    >
      {/* Left: Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Activity size={18} color="white" />
        </div>
        <div>
          <h1
            style={{
              fontSize: 15,
              fontWeight: 600,
              color: '#f1f5f9',
              letterSpacing: '-0.01em',
              lineHeight: 1.2,
              margin: 0,
            }}
          >
            行业拥挤度监测面板
          </h1>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>
            Sector Crowding Monitor
          </div>
        </div>
      </div>

      {/* Center: Industry Name + Date */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            padding: '4px 14px',
            background: '#1a2236',
            borderRadius: 6,
            border: '1px solid #1e293b',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>
            {industryName}
          </span>
        </div>
        <div style={{ fontSize: 12, color: '#64748b' }}>
          数据截止: {updateDate}
        </div>
      </div>

      {/* Right: Gauge + Refresh */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* Composite Score Gauge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              综合拥挤度
            </div>
            <div style={{ fontSize: 11, color: level.color, fontWeight: 600 }}>
              {level.label}
            </div>
          </div>
          <div style={{ position: 'relative', width: 50, height: 50 }}>
            <svg width="50" height="50" viewBox="0 0 50 50">
              <circle
                cx="25"
                cy="25"
                r="22"
                fill="none"
                stroke="#1e293b"
                strokeWidth="4"
              />
              <circle
                cx="25"
                cy="25"
                r="22"
                fill="none"
                stroke={level.color}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                transform="rotate(-90 25 25)"
                className="gauge-circle"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: 700,
                fontFamily: "'JetBrains Mono', monospace",
                color: level.color,
              }}
            >
              {compositeScore}
            </div>
          </div>
        </div>

        {/* Refresh Button */}
        <button
          onClick={onRefresh}
          style={{
            width: 32,
            height: 32,
            borderRadius: 6,
            border: '1px solid #1e293b',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#94a3b8',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#334155';
            e.currentTarget.style.color = '#f1f5f9';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#1e293b';
            e.currentTarget.style.color = '#94a3b8';
          }}
        >
          <RefreshCw size={15} />
        </button>
      </div>
    </header>
  );
}
