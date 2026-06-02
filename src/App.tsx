import { useState, useCallback } from 'react';
import type { Industry, MetricKey } from '@/types';
import { swIndustries } from '@/data/industries';
import { getIndustryData } from '@/data/crowdingData';
import { Header } from '@/sections/Header';
import { Sidebar } from '@/sections/Sidebar';
import { MetricCards } from '@/sections/MetricCards';
import { MainChart } from '@/sections/MainChart';
import { StockRanking } from '@/sections/StockRanking';

function App() {
  const [selectedIndustry, setSelectedIndustry] = useState<Industry>(swIndustries[4]); // Default to 电子
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('turnoverRatio');
  const [refreshKey, setRefreshKey] = useState(0);

  const industryData = getIndustryData(selectedIndustry);

  const handleRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const currentMetric = industryData.metrics.find((m) => m.key === selectedMetric) || industryData.metrics[0];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: '#0b0f19',
      }}
    >
      {/* Header */}
      <Header
        industryName={selectedIndustry.name}
        updateDate={industryData.updateDate}
        compositeScore={industryData.compositeScore}
        onRefresh={handleRefresh}
      />

      {/* Main Content */}
      <div
        style={{
          display: 'flex',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {/* Sidebar */}
        <Sidebar
          selectedIndustry={selectedIndustry}
          onSelectIndustry={setSelectedIndustry}
        />

        {/* Content Area */}
        <main
          key={refreshKey}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            padding: 16,
            overflow: 'auto',
            minWidth: 0,
          }}
        >
          {/* Metric Cards */}
          <MetricCards
            metrics={industryData.metrics}
            selectedMetric={selectedMetric}
            onSelectMetric={setSelectedMetric}
          />

          {/* Chart + Ranking */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              flex: 1,
              minHeight: 0,
            }}
          >
            {/* Main Chart - fixed min height to ensure visibility */}
            <div style={{ flex: '1 1 auto', minHeight: 320 }}>
              <MainChart
                metric={currentMetric}
                indexOHLC={industryData.indexOHLC}
              />
            </div>

            {/* Stock Rankings - compact, scrollable */}
            <div style={{ flex: '0 0 auto', maxHeight: 220, overflow: 'hidden' }}>
              <StockRanking
                d1={industryData.stockRanks.d1}
                d5={industryData.stockRanks.d5}
                d10={industryData.stockRanks.d10}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
