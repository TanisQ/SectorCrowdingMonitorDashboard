import { useState, useMemo, useEffect } from 'react';
import { ChevronRight, ChevronDown, Search, Layers } from 'lucide-react';
import type { Industry } from '@/types';
import { swIndustries, level2ToParent } from '@/data/industries';
import { getIndustryData } from '@/data/crowdingData';

interface SidebarProps {
  selectedIndustry: Industry;
  onSelectIndustry: (industry: Industry) => void;
}

type Level = 'level1' | 'level2';

export function Sidebar({ selectedIndustry, onSelectIndustry }: SidebarProps) {
  const [level, setLevel] = useState<Level>('level1');
  const [expandedCodes, setExpandedCodes] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');

  // Auto-expand parent when a level-2 industry is selected
  useEffect(() => {
    const parentCode = level2ToParent[selectedIndustry.code];
    if (parentCode) {
      setExpandedCodes((prev) => {
        const next = new Set(prev);
        next.add(parentCode);
        return next;
      });
    }
  }, [selectedIndustry.code]);

  const toggleExpand = (code: string) => {
    setExpandedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  // Get all industries based on current level view
  const displayIndustries = useMemo(() => {
    if (level === 'level1') {
      return swIndustries;
    }
    // Flatten for level2 view
    return swIndustries.flatMap((parent) => [
      parent,
      ...(parent.children || []),
    ]);
  }, [level]);

  const filteredIndustries = useMemo(() => {
    if (!searchQuery.trim()) return displayIndustries;
    const q = searchQuery.toLowerCase();
    return displayIndustries.filter((ind) => ind.name.toLowerCase().includes(q));
  }, [displayIndustries, searchQuery]);

  const isActive = (ind: Industry) => ind.code === selectedIndustry.code;

  const getCrowdingMiniBar = (code: string) => {
    try {
      const data = getIndustryData({ code, name: '' });
      return data.compositeScore;
    } catch {
      return 50;
    }
  };

  const MiniCrowdingBar = ({ score }: { score: number }) => {
    let color = '#22c55e';
    if (score >= 80) color = '#dc2626';
    else if (score >= 60) color = '#f59e0b';
    else if (score >= 30) color = '#3b82f6';

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div
          style={{
            width: 40,
            height: 3,
            background: '#1e293b',
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${score}%`,
              height: '100%',
              background: color,
              borderRadius: 2,
              transition: 'width 0.3s ease',
            }}
          />
        </div>
        <span
          style={{
            fontSize: 10,
            fontFamily: "'JetBrains Mono', monospace",
            color: '#64748b',
            minWidth: 22,
            textAlign: 'right',
          }}
        >
          {score}
        </span>
      </div>
    );
  };

  return (
    <aside
      style={{
        width: 280,
        background: '#0f1520',
        borderRight: '1px solid #1e293b',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {/* Level Switcher */}
      <div
        style={{
          padding: '12px 12px 0',
          display: 'flex',
          gap: 4,
        }}
      >
        <button
          onClick={() => setLevel('level1')}
          className={level === 'level1' ? 'tab-pill active' : 'tab-pill'}
        >
          <Layers size={12} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
          一级行业
        </button>
        <button
          onClick={() => setLevel('level2')}
          className={level === 'level2' ? 'tab-pill active' : 'tab-pill'}
        >
          二级行业
        </button>
      </div>

      {/* Search */}
      <div style={{ padding: '10px 12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            background: '#1a2236',
            borderRadius: 6,
            border: '1px solid #1e293b',
          }}
        >
          <Search size={13} color="#64748b" />
          <input
            type="text"
            placeholder="搜索行业..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#f1f5f9',
              fontSize: 12,
              width: '100%',
              fontFamily: 'Inter, sans-serif',
            }}
          />
        </div>
      </div>

      {/* Industry List */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          padding: '0 6px 12px',
        }}
      >
        {level === 'level1' ? (
          // Level 1 tree view
          swIndustries.map((industry) => {
            const isExpanded = expandedCodes.has(industry.code);
            const hasChildren = industry.children && industry.children.length > 0;
            const isSel = isActive(industry);
            const score = getCrowdingMiniBar(industry.code);

            return (
              <div key={industry.code}>
                <div
                  className={`industry-item ${isSel ? 'active' : ''}`}
                  style={{
                    padding: '6px 8px 6px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                  onClick={() => {
                    onSelectIndustry(industry);
                    if (hasChildren) toggleExpand(industry.code);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1, minWidth: 0 }}>
                    {hasChildren && (
                      <span style={{ position: 'absolute', left: 8, color: '#64748b', fontSize: 10 }}>
                        {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: isSel ? 600 : 400,
                        color: isSel ? '#3b82f6' : '#94a3b8',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {industry.name}
                    </span>
                  </div>
                  <MiniCrowdingBar score={score} />
                </div>

                {/* Level 2 children */}
                {isExpanded && hasChildren && (
                  <div style={{ paddingLeft: 12 }}>
                    {industry.children!.map((child) => {
                      const childSel = isActive(child);
                      const childScore = getCrowdingMiniBar(child.code);
                      return (
                        <div
                          key={child.code}
                          className={`industry-item ${childSel ? 'active' : ''}`}
                          style={{
                            padding: '5px 8px 5px 28px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectIndustry(child);
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: childSel ? 600 : 400,
                              color: childSel ? '#3b82f6' : '#64748b',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {child.name}
                          </span>
                          <MiniCrowdingBar score={childScore} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          // Level 2 flat view
          filteredIndustries.map((industry) => {
            const sel = isActive(industry);
            const score = getCrowdingMiniBar(industry.code);
            const isParent = swIndustries.some((p) => p.code === industry.code);

            return (
              <div
                key={industry.code}
                className={`industry-item ${sel ? 'active' : ''}`}
                style={{
                  padding: '6px 8px 6px 24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
                onClick={() => onSelectIndustry(industry)}
              >
                <span
                  style={{
                    fontSize: isParent ? 12 : 11,
                    fontWeight: sel ? 600 : isParent ? 500 : 400,
                    color: sel ? '#3b82f6' : isParent ? '#94a3b8' : '#64748b',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {isParent && (
                    <Layers size={10} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
                  )}
                  {industry.name}
                </span>
                <MiniCrowdingBar score={score} />
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
