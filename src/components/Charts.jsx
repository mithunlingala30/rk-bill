import { useState } from 'react';
import { MATERIALS } from '../config';
import { num } from '../lib/format';

/**
 * Interactive grouped bar chart comparing Raw Received, Ground, and Oil Produced per material.
 */
export function MaterialComparisonChart({ raw, oil }) {
  const [hover, setHover] = useState(null);

  const data = MATERIALS.map((m) => ({
    key: m.key,
    name: m.name,
    color: m.color,
    received: raw[m.key]?.received || 0,
    ground: raw[m.key]?.ground || 0,
    oil: oil[m.key]?.produced || 0,
  }));

  const maxVal = Math.max(10, ...data.flatMap((d) => [d.received, d.ground, d.oil]));
  const W = 560;
  const H = 220;
  const pad = { top: 16, right: 16, bottom: 32, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const groupW = plotW / data.length;
  const barW = Math.min(22, (groupW - 24) / 3);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));

  return (
    <div className="chart-wrap">
      <div className="chart-head">
        <div>
          <h3>Material flow by crop</h3>
          <p className="sub">Received vs. ground (kg) &amp; oil produced (L)</p>
        </div>
        <div className="chart-legend">
          <span><i style={{ background: 'var(--forest)' }} /> Received</span>
          <span><i style={{ background: 'var(--raw)' }} /> Ground</span>
          <span><i style={{ background: 'var(--gold)' }} /> Oil</span>
        </div>
      </div>

      <div className="chart-svg-box">
        <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label="Material flow comparison chart">
          {ticks.map((t, idx) => {
            const y = pad.top + plotH - (t / maxVal) * plotH;
            return (
              <g key={idx}>
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="var(--line)" strokeDasharray={idx === 0 ? undefined : '3 3'} />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-axis-text">{num(t, 0)}</text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const cx = pad.left + groupW * i + groupW / 2;
            const bars = [
              { label: 'Received', val: d.received, unit: 'kg', fill: 'var(--forest)' },
              { label: 'Ground', val: d.ground, unit: 'kg', fill: 'var(--raw)' },
              { label: 'Oil', val: d.oil, unit: 'L', fill: 'var(--gold)' },
            ];
            const totalW = bars.length * barW + (bars.length - 1) * 4;
            const startX = cx - totalW / 2;

            return (
              <g key={d.key} onMouseEnter={() => setHover({ ...d, cx })} onMouseLeave={() => setHover(null)}>
                <rect x={pad.left + groupW * i} y={pad.top} width={groupW} height={plotH} fill="transparent" />
                {bars.map((b, bi) => {
                  const bh = Math.max(b.val > 0 ? 3 : 0, (b.val / maxVal) * plotH);
                  const bx = startX + bi * (barW + 4);
                  const by = pad.top + plotH - bh;
                  return (
                    <rect
                      key={b.label}
                      x={bx}
                      y={by}
                      width={barW}
                      height={bh}
                      rx={4}
                      fill={b.fill}
                      opacity={hover && hover.key !== d.key ? 0.45 : 1}
                      style={{ transition: 'opacity 180ms ease, height 300ms ease' }}
                    />
                  );
                })}
                <text x={cx} y={H - 10} textAnchor="middle" className="chart-axis-text strong">{d.name}</text>
              </g>
            );
          })}
        </svg>

        {hover && (
          <div className="chart-tooltip">
            <b>{hover.name}</b>
            <div>Received: <span>{num(hover.received, 0)} kg</span></div>
            <div>Ground: <span>{num(hover.ground, 0)} kg</span></div>
            <div>Oil: <span>{num(hover.oil, 0)} L</span></div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Donut chart showing stock utilization & oil share across materials.
 */
export function StockDonutChart({ totals, oil }) {
  const [active, setActive] = useState(null);

  const slices = MATERIALS.map((m) => ({
    key: m.key,
    name: m.name,
    color: m.color,
    value: oil[m.key]?.produced || 0,
  })).filter((s) => s.value > 0);

  const totalOil = slices.reduce((a, s) => a + s.value, 0);
  const R = 64;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="chart-wrap">
      <div className="chart-head">
        <div>
          <h3>Oil output mix</h3>
          <p className="sub">Share of total oil produced ({num(totals.oilProduced, 0)} L)</p>
        </div>
      </div>

      <div className="donut-layout">
        <div className="donut-box">
          <svg viewBox="0 0 180 180" className="donut-svg" role="img" aria-label="Oil output mix donut chart">
            <circle cx="90" cy="90" r={R} fill="none" stroke="var(--bg)" strokeWidth="22" />
            {totalOil > 0 ? slices.map((s) => {
              const frac = s.value / totalOil;
              const dash = frac * C;
              const currentOffset = offset;
              offset += dash;
              const isActive = active?.key === s.key;
              return (
                <circle
                  key={s.key}
                  cx="90"
                  cy="90"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={isActive ? 26 : 22}
                  strokeDasharray={`${dash} ${C - dash}`}
                  strokeDashoffset={-currentOffset}
                  transform="rotate(-90 90 90)"
                  style={{ transition: 'stroke-width 160ms ease, opacity 160ms ease', cursor: 'pointer' }}
                  opacity={active && !isActive ? 0.45 : 1}
                  onMouseEnter={() => setActive(s)}
                  onMouseLeave={() => setActive(null)}
                />
              );
            }) : (
              <circle cx="90" cy="90" r={R} fill="none" stroke="var(--line)" strokeWidth="22" strokeDasharray="4 4" />
            )}
          </svg>
          <div className="donut-center">
            <b>{active ? `${num((active.value / totalOil) * 100, 0)}%` : num(totals.oilProduced, 0)}</b>
            <span>{active ? active.name : 'Total L'}</span>
          </div>
        </div>

        <div className="donut-list">
          {totalOil > 0 ? slices.map((s) => (
            <div
              key={s.key}
              className={`donut-row ${active?.key === s.key ? 'on' : ''}`}
              onMouseEnter={() => setActive(s)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="donut-dot" style={{ background: s.color }} />
              <span className="donut-name">{s.name}</span>
              <b>{num(s.value, 0)} L</b>
            </div>
          )) : (
            <p className="sub" style={{ margin: 0 }}>No oil produced yet. Grind raw material to see the breakdown.</p>
          )}
        </div>
      </div>
    </div>
  );
}
