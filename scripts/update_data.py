#!/usr/bin/env python3
"""
A股行业拥挤度面板 - 每日数据更新脚本
用法: python update_data.py
建议定时: 每天 15:30 (收盘后30分钟，等Tushare数据同步)
"""
import tushare as ts
import pandas as pd
import numpy as np
import json
import os
import sys
import time
import math
import subprocess
from datetime import datetime
import warnings
warnings.filterwarnings('ignore')

# ========== 配置 ==========
TOKEN = "a3db774610e6a034fa51634e408db87373bf24e205abf64c7d1f37f0"
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(PROJECT_DIR, 'src', 'data', 'crowding_data.json')
DAYS = 252  # 252个交易日 ≈ 1年
# ==========================

def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

def clean_nan(obj):
    if isinstance(obj, dict):
        return {k: clean_nan(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [clean_nan(v) for v in obj]
    elif isinstance(obj, float):
        if math.isnan(obj) or math.isinf(obj):
            return 0.0
        return round(obj, 4)
    return obj

def calc_pct(val, all_vals):
    s = sorted([v for v in all_vals if not (math.isnan(v) or math.isinf(v))])
    if not s:
        return 50
    rank = sum(1 for v in s if v < val)
    return (rank / len(s)) * 100

def main():
    log("=" * 60)
    log("开始更新行业拥挤度数据")
    log("=" * 60)

    # 1. 初始化Tushare
    ts.set_token(TOKEN)
    pro = ts.pro_api()
    log("Tushare 已连接")

    # 2. 获取交易日历
    log("获取交易日历...")
    cal = pro.trade_cal(exchange='SSE', start_date='20240601', end_date='20260630', is_open='1')
    all_dates = cal['cal_date'].tolist()  # DESC
    last_n = all_dates[:DAYS]
    latest_date = last_n[0]
    log(f"最新交易日: {latest_date}, 共{DAYS}天")

    # 3. 获取行业分类
    log("获取申万行业分类...")
    sw_l1 = pro.index_classify(level='L1', src='SW2021')
    sw_l2 = pro.index_classify(level='L2', src='SW2021')

    l1_map = {r['industry_code']: {'name': r['industry_name'], 'idx': r['index_code']} for _, r in sw_l1.iterrows()}
    l2_map = {r['industry_code']: {'name': r['industry_name'], 'idx': r['index_code'], 'parent': r['parent_code']} for _, r in sw_l2.iterrows()}
    all_industries = {**l1_map, **l2_map}

    # 4. 获取行业成分股
    log("获取行业成分股...")
    industry_members = {}
    for code, info in sorted(all_industries.items()):
        try:
            members = pro.index_member(index_code=info['idx'])
            industry_members[code] = members[members['is_new'] == 'Y']['con_code'].unique().tolist()
        except:
            industry_members[code] = []
        time.sleep(0.12)

    # 5. 获取日度行情
    log("获取日度行情...")
    all_daily = []
    for td in last_n:
        try:
            df = pro.daily(trade_date=td)
            if df is not None:
                all_daily.append(df)
        except:
            pass
        time.sleep(0.08)
    daily_df = pd.concat(all_daily, ignore_index=True)
    log(f"日度行情: {len(daily_df):,} 条")

    # 6. 获取复权因子（前复权）
    log("获取复权因子...")
    all_stocks = daily_df['ts_code'].unique().tolist()
    all_adj = []
    for i in range(0, len(all_stocks), 400):
        batch = all_stocks[i:i+400]
        try:
            df = pro.adj_factor(ts_code=','.join(batch), start_date=last_n[-1], end_date=latest_date)
            if df is not None and len(df) > 0:
                all_adj.append(df)
        except:
            pass
        time.sleep(0.25)

    adj_df = pd.concat(all_adj, ignore_index=True)
    adj_latest = adj_df.groupby('ts_code')['adj_factor'].first().reset_index()
    adj_latest.columns = ['ts_code', 'adj_factor_latest']
    adj_df = adj_df.merge(adj_latest, on='ts_code')
    adj_df['fwd_adj'] = adj_df['adj_factor'] / adj_df['adj_factor_latest']

    daily_df = daily_df.merge(adj_df[['ts_code', 'trade_date', 'fwd_adj']], on=['ts_code', 'trade_date'], how='left')
    daily_df['fwd_adj'] = daily_df['fwd_adj'].fillna(1.0)

    # 前复权OHLC
    for col in ['open', 'high', 'low', 'close']:
        daily_df[f'adj_{col}'] = daily_df[col] * daily_df['fwd_adj']

    # 7. 获取换手率+市值
    log("获取换手率+市值...")
    all_basic = []
    for td in last_n:
        try:
            df = pro.daily_basic(trade_date=td)
            if df is not None:
                all_basic.append(df[['ts_code', 'trade_date', 'turnover_rate', 'circ_mv']])
        except:
            pass
        time.sleep(0.08)
    basic_df = pd.concat(all_basic, ignore_index=True)
    basic_df['turnover_rate'] = pd.to_numeric(basic_df['turnover_rate'], errors='coerce')
    basic_df['circ_mv'] = pd.to_numeric(basic_df['circ_mv'], errors='coerce')
    daily_df = daily_df.merge(basic_df, on=['ts_code', 'trade_date'], how='left')

    # 8. 映射股票到行业
    stock_to_l1 = {}
    stock_to_l2 = {}
    for ic, stocks in industry_members.items():
        if ic in l1_map:
            for s in stocks: stock_to_l1[s] = ic
        elif ic in l2_map:
            for s in stocks:
                if s not in stock_to_l2: stock_to_l2[s] = ic

    daily_df['l1_code'] = daily_df['ts_code'].map(stock_to_l1)
    daily_df['l2_code'] = daily_df['ts_code'].map(stock_to_l2)

    l1_df = daily_df[daily_df['l1_code'].notna()].copy()
    l2_df = daily_df[daily_df['l2_code'].notna()].copy()

    # 市场合计
    daily_total = daily_df.groupby('trade_date')['amount'].sum().reset_index()
    daily_total.columns = ['trade_date', 'total_amount']
    daily_market_to = daily_df.groupby('trade_date')['turnover_rate'].mean().reset_index()
    daily_market_to.columns = ['trade_date', 'market_to']

    # 9. 计算所有行业指标
    log("计算拥挤度指标...")
    sn_df = pro.stock_basic(exchange='', list_status='L', fields='ts_code,name')
    sn = dict(zip(sn_df['ts_code'], sn_df['name']))

    results = {}
    for code in sorted(all_industries.keys()):
        is_l1 = code in l1_map
        group = l1_df[l1_df['l1_code'] == code] if is_l1 else l2_df[l2_df['l2_code'] == code]
        if len(group) == 0: continue

        di = group.groupby('trade_date').agg(
            amount=('amount', 'sum'),
            to=('turnover_rate', lambda x: pd.to_numeric(x, errors='coerce').mean())
        ).reset_index()
        di = di.merge(daily_total, on='trade_date').merge(daily_market_to, on='trade_date')
        di['tr'] = (di['amount'] / di['total_amount'] * 100).replace([np.inf, -np.inf], 0)
        di['rt'] = (di['to'] / di['market_to']).replace([np.inf, -np.inf], 0)
        di = di.sort_values('trade_date', ascending=False)

        lt, lrt = di.iloc[0]['tr'], di.iloc[0]['rt']
        tp = calc_pct(lt, di['tr'].tolist())
        rtp = calc_pct(lrt, di['rt'].tolist())

        # 新高+MA30
        pv = group.pivot_table(index='ts_code', columns='trade_date', values='adj_close', aggfunc='last')
        dc = sorted(pv.columns)
        pv = pv[dc]
        vl = [s for s in pv.index if s in group['ts_code'].values]

        if len(vl) > 0 and pv.shape[1] >= 2:
            sb = pv.loc[vl]
            lc = sb.iloc[:, -1]
            nh = (lc > sb.iloc[:, max(0, sb.shape[1]-61):-1].max(axis=1)).sum() / len(vl) * 100
            ma = (lc > sb.iloc[:, -30:].mean(axis=1)).sum() / len(vl) * 100 if sb.shape[1] >= 30 else 0
        else:
            nh = 0; ma = 0

        # OHLC
        def w(g):
            tm = g['circ_mv'].sum()
            if tm > 0:
                return pd.Series({c: (g[f'adj_{c}']*g['circ_mv']).sum()/tm for c in ['open','high','low','close']})
            return pd.Series({c: g[f'adj_{c}'].mean() for c in ['open','high','low','close']})

        oc = group.groupby('trade_date').apply(w, include_groups=False).reset_index().sort_values('trade_date')
        if len(oc) > 0 and oc['close'].iloc[0] > 0:
            b = oc['close'].iloc[0]
            for c in ['open','high','low','close']: oc[f'n{c}'] = oc[c] / b * 1000
        else:
            for c in ['open','high','low','close']: oc[f'n{c}'] = 1000
        oc = oc.sort_values('trade_date', ascending=False)

        # 排行
        if len(vl) > 0 and pv.shape[1] >= 2:
            sb = pv.loc[vl]
            def mk(ret):
                t = ret.nlargest(5); b = ret.nsmallest(5)
                return {'top': [{'name': sn.get(c, c), 'code': c, 'change': round(r, 2)} for c, r in t.items()],
                        'bottom': [{'name': sn.get(c, c), 'code': c, 'change': round(r, 2)} for c, r in b.items()]}
            rk = {'d1': mk((sb.iloc[:, -1]/sb.iloc[:, -2]-1)*100),
                  'd5': mk((sb.iloc[:, -1]/sb.iloc[:, -5]-1)*100),
                  'd10': mk((sb.iloc[:, -1]/sb.iloc[:, -10]-1)*100)}
        else:
            rk = {'d1': {'top': [], 'bottom': []}, 'd5': {'top': [], 'bottom': []}, 'd10': {'top': [], 'bottom': []}}

        def toh(d, col): return [{'date': str(r['trade_date']), 'value': round(float(r[col]), 2)} for _, r in d.iterrows()]

        if is_l1:
            results[code] = {'tr': round(float(lt), 2), 'tp': round(tp), 'rt': round(float(lrt), 2), 'rp': round(rtp),
                'nh': round(nh, 1), 'ma': round(ma, 1),
                'th': toh(di, 'tr'), 'rh': toh(di, 'rt'),
                'oh': [{'date': str(r['trade_date']), 'open': round(r['nopen'], 2), 'high': round(r['nhigh'], 2), 'low': round(r['nlow'], 2), 'close': round(r['nclose'], 2)} for _, r in oc.iterrows()],
                'rk': rk}
        else:
            results[code] = {'tr': round(float(lt), 2), 'tp': round(tp), 'rt': round(float(lrt), 2), 'rp': round(rtp),
                'nh': round(nh, 1), 'ma': round(ma, 1),
                'th': toh(di.head(30), 'tr'), 'rh': toh(di.head(30), 'rt'),
                'oh': [{'date': str(r['trade_date']), 'open': round(r['nopen'], 2), 'high': round(r['nhigh'], 2), 'low': round(r['nlow'], 2), 'close': round(r['nclose'], 2)} for _, r in oc.head(30).iterrows()],
                'rk': rk}

    log(f"完成 {len(results)} 个行业计算")

    # 10. 构建JSON
    log("构建JSON...")
    all_nh = [results[c]['nh'] for c in results]
    all_ma = [results[c]['ma'] for c in results]
    l2_to_parent = {c: i['parent'] for c, i in l2_map.items()}

    final_data = {}
    for code, r in results.items():
        is_l1 = code in l1_map
        nhp = calc_pct(r['nh'], all_nh)
        mp = calc_pct(r['ma'], all_ma)
        cs = round(r['tp'] * 0.25 + r['rp'] * 0.20 + nhp * 0.20 + mp * 0.20 + 50 * 0.15)

        entry = {
            'industryCode': code, 'industryName': (l1_map if is_l1 else l2_map)[code]['name'],
            'updateDate': str(latest_date), 'compositeScore': int(min(100, max(0, cs))),
            'metrics': [
                {'name': '成交额占比', 'key': 'turnoverRatio', 'value': r['tr'], 'unit': '%', 'percentile': r['tp'], 'history': r['th'], 'sparkline': [d['value'] for d in r['th'][:30]]},
                {'name': '相对换手率', 'key': 'relativeTurnover', 'value': r['rt'], 'unit': 'x', 'percentile': r['rp'], 'history': r['rh'], 'sparkline': [d['value'] for d in r['rh'][:30]]},
                {'name': '新高个股占比', 'key': 'newHighRatio', 'value': r['nh'], 'unit': '%', 'percentile': round(nhp), 'history': r['th'], 'sparkline': [r['nh']] * min(30, len(r['th']))},
                {'name': '站上MA30占比', 'key': 'aboveMA30', 'value': r['ma'], 'unit': '%', 'percentile': round(mp), 'history': r['th'], 'sparkline': [r['ma']] * min(30, len(r['th']))},
                {'name': '融资情绪', 'key': 'marginSentiment', 'value': 0.0, 'unit': '%', 'percentile': 50, 'history': r['th'], 'sparkline': [0.0] * min(30, len(r['th']))},
            ],
            'stockRanks': r['rk'], 'indexOHLC': r['oh'],
        }
        if not is_l1:
            entry['parentCode'] = l2_to_parent.get(code, '')
            entry['isLevel2'] = True
        final_data[code] = entry

    # 保存
    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    with open(DATA_PATH, 'w', encoding='utf-8') as f:
        json.dump(clean_nan(final_data), f, ensure_ascii=False, indent=2)

    file_size = os.path.getsize(DATA_PATH)
    log(f"JSON已保存: {file_size:,} bytes")
    log(f"行业数: {len(final_data)} (一级:{sum(1 for c in final_data if c in l1_map)}, 二级:{sum(1 for c in final_data if c in l2_map)})")
    log("数据更新完成!")

if __name__ == '__main__':
    try:
        main()
        sys.exit(0)
    except Exception as e:
        log(f"错误: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
