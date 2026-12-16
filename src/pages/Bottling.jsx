import { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { MATERIALS, MAT, SIZES } from '../config';
import { useStore } from '../store/StoreProvider';
import { DataTable, Empty, ExportButtons, PageHead, Pager, Tile, ViewOnly } from '../components/ui';
import { bottlingDataset, stockDataset } from '../lib/export/datasets';
import { num, todayStr, r3 } from '../lib/format';

export default function Bottling() {
  const { state, derived: d, actions, isAdmin, busy } = useStore();
  const [oil, setOil] = useState('groundnut');
  const [date, setDate] = useState(todayStr());
  const [counts, setCounts] = useState({});
  const tank = d.oil[oil].tank;
  const used = r3(SIZES.reduce((a, s) => a + (counts[s.key] || 0) * s.litres, 0));
  const bottles = SIZES.reduce((a, s) => a + (counts[s.key] || 0), 0);
  const over = used > tank + 0.0005;
  const setCount = (k, v) => setCounts((p) => ({ ...p, [k]: Math.max(0, Math.floor(Number(v) || 0)) }));

  const save = async () => {
    const clean = Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0));
    if (!bottles || over) return;
    const res = await actions.addBottling({ oil, date, counts: clean });
    if (res.ok) setCounts({});
  };

  const ds = bottlingDataset(state);
  const stock = stockDataset(state, d);
  const t = d.totals;

  return (
    <>
      <PageHead title="Bottling" sub="Fill the oil you gained into bottles, and see how many of each size are ready to sell.">
        <ExportButtons datasets={[ds, stock]} file="RK-Bottling" title="Bottling and stock" disabled={!ds.rows.length}
          kpis={[{ label: 'Oil in tank', value: `${num(t.oilTank, 0)} L` }, { label: 'Oil bottled', value: `${num(t.oilBottled, 0)} L` }, { label: 'Bottles made', value: num(t.bottlesMade, 0) }, { label: 'Bottles in stock', value: num(t.bottlesStock, 0) }]} />
      </PageHead>

      <h2 style={{ fontSize: 16, marginBottom: 10 }}>Bottles filled, by size</h2>
      <div className="size-strip">
        {SIZES.map((s) => (
          <Tile key={s.key} tone="bottle" label={`${s.label} bottles`} value={num(d.sizeTotals[s.key].made, 0)} foot={`${num(d.sizeTotals[s.key].stock, 0)} in stock`} />
        ))}
      </div>

      <div className="grid cols-2 wide-left">
        {!isAdmin ? <ViewOnly what="bottling runs" /> : <div className="card sticky-col">
          <h2>Fill bottles</h2>
          <p className="sub">Choose the oil, then enter how many bottles of each size.</p>
          <div className="chips">
            {MATERIALS.map((m) => (
              <button key={m.key} className={`chip ${oil === m.key ? 'on' : ''}`} onClick={() => { setOil(m.key); setCounts({}); }}>
                <i style={{ background: m.color }} />{m.name} <small>{num(d.oil[m.key].tank, 0)} L</small>
              </button>
            ))}
          </div>
          <div className="sizes">
            {SIZES.map((s) => {
              const n = counts[s.key] || 0;
              return (
                <div key={s.key} className={`size ${n ? 'has' : ''}`}>
                  <b>{s.label}</b>
                  <small>{n ? `${num(n * s.litres, 1)} L` : ''}</small>
                  <div className="stepper">
                    <button type="button" aria-label={`Fewer ${s.label}`} onClick={() => setCount(s.key, n - 1)}><Minus size={14} /></button>
                    <input type="number" min="0" inputMode="numeric" aria-label={`${s.label} bottles`} value={n || ''} placeholder="0" onChange={(e) => setCount(s.key, e.target.value)} />
                    <button type="button" aria-label={`More ${s.label}`} onClick={() => setCount(s.key, n + 1)}><Plus size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="sumbar">
            <div><span>Bottles</span><b>{num(bottles, 0)}</b></div>
            <div className={over ? 'over' : ''}><span>Oil used</span><b>{num(used, 1)} L</b></div>
            <div className={over ? 'over' : ''}><span>Left in tank</span><b>{num(tank - used, 1)} L</b></div>
          </div>
          {over && <div className="warn err">That needs {num(used, 1)} L but only {num(tank, 1)} L of {MAT[oil].oil.toLowerCase()} is in the tank. Grind more on the previous step or reduce the bottles.</div>}
          <label className="field"><span>Date</span><input className="input" type="date" max={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button className="btn primary big" disabled={!bottles || over || busy} onClick={save}>Save bottling</button>
        </div>}

        <div className="grid">
          <div className="card">
            <h2>Bottles in stock</h2>
            <p className="sub">Filled and not yet sold.</p>
            <div className="table-wrap">
              <table className="dt">
                <thead><tr><th>Oil</th>{SIZES.map((s) => <th key={s.key} className="r">{s.label}</th>)}<th className="r">Oil in tank</th></tr></thead>
                <tbody>
                  {MATERIALS.map((m) => (
                    <tr key={m.key}>
                      <td>{m.oil}</td>
                      {SIZES.map((s) => <td key={s.key} className="r">{num(d.bottles[m.key][s.key].stock, 0)}</td>)}
                      <td className="r">{num(d.oil[m.key].tank, 1)} L</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td>Total</td>{SIZES.map((s) => <td key={s.key} className="r">{num(d.sizeTotals[s.key].stock, 0)}</td>)}<td className="r">{num(t.oilTank, 1)} L</td></tr></tfoot>
              </table>
            </div>
          </div>
          <div className="card">
            <h2>Bottling history</h2>
            <p className="sub">Each run, with the oil it used.</p>
            <DataTable ds={ds} empty={<Empty title="No bottling yet">Fill your first bottles using the form.</Empty>}
              actions={!isAdmin ? undefined : (r) => <button className="icon-btn" aria-label="Delete run" onClick={() => window.confirm('Remove this bottling run?') && actions.deleteBottling(r.id)}><Trash2 size={15} /></button>} />
          </div>
        </div>
      </div>
      <Pager index={2} />
    </>
  );
}
