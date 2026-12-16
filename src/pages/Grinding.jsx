import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MATERIALS, MAT } from '../config';
import { useStore } from '../store/StoreProvider';
import { DataTable, Empty, ExportButtons, Field, PageHead, Pager, Tile, ViewOnly } from '../components/ui';
import { grindingDataset } from '../lib/export/datasets';
import { massWarning } from '../lib/calc';
import { num, todayStr } from '../lib/format';
import { OIL_DENSITY } from '../config';

export default function Grinding() {
  const { state, derived: d, actions, isAdmin, busy } = useStore();
  const t = d.totals;
  const [f, setF] = useState({ material: 'groundnut', raw: '', oil: '', cake: '', date: todayStr() });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const stock = d.raw[f.material].stock;
  const raw = Number(f.raw) || 0;
  const oil = Number(f.oil) || 0;
  const cake = Number(f.cake) || 0;
  const over = raw > stock + 0.0005;
  const warn = massWarning(raw, oil, cake);
  const loss = raw - oil * OIL_DENSITY - cake;
  const ds = grindingDataset(state);

  const submit = async (e) => {
    e.preventDefault();
    if (!(raw > 0) || over) return;
    const res = await actions.addGrinding({ material: f.material, raw, oil, cake, date: f.date });
    if (res.ok) setF((p) => ({ ...p, raw: '', oil: '', cake: '' }));
  };

  return (
    <>
      <PageHead title="Grinding" sub="How much raw material went into the press, and the oil and cake that came out.">
        <ExportButtons datasets={[ds]} file="RK-Grinding" title="Grinding batches" disabled={!ds.rows.length}
          kpis={[{ label: 'Ground', value: `${num(t.rawGround, 0)} kg` }, { label: 'Oil', value: `${num(t.oilProduced, 0)} L` }, { label: 'Cake', value: `${num(t.cakeProduced, 0)} kg` }, { label: 'Oil per 100 kg', value: `${num(t.yieldPer100, 1)} L` }]} />
      </PageHead>

      <div className="stats">
        <Tile tone="raw" label="Raw material ground" value={num(t.rawGround, 0)} unit="kg" foot={`${num(t.rawStock, 0)} kg waiting to be ground`} />
        <Tile tone="oil" label="Oil gained" value={num(t.oilProduced, 0)} unit="L" foot={`${num(t.oilTank, 0)} L in the tank`} />
        <Tile tone="cake" label="Cake gained" value={num(t.cakeProduced, 0)} unit="kg" foot={`${num(t.cakeStock, 0)} kg unsold`} />
        <Tile tone="money" label="Oil per 100 kg ground" value={num(t.yieldPer100, 1)} unit="L" foot="Across all batches" />
      </div>

      <div className="grid cols-2">
        {isAdmin ? <form className="card sticky-col" onSubmit={submit}>
          <h2>New grinding batch</h2>
          <p className="sub">Enter what went in and what came out.</p>
          <div className="chips">
            {MATERIALS.map((m) => (
              <button type="button" key={m.key} className={`chip ${f.material === m.key ? 'on' : ''}`} onClick={() => set('material', m.key)}>
                <i style={{ background: m.color }} />{m.name} <small>{num(d.raw[m.key].stock, 0)} kg</small>
              </button>
            ))}
          </div>
          <Field label={`${MAT[f.material].raw} to grind`} unit="kg" hint={<>Available: {num(stock, 1)} kg {stock > 0 && <button type="button" className="btn sm ghost" onClick={() => set('raw', String(stock))}>Use all</button>}</>}>
            <input className="input" type="number" min="0" step="any" inputMode="decimal" required value={f.raw} onChange={(e) => set('raw', e.target.value)} />
          </Field>
          <div className="row2">
            <Field label="Oil gained" unit="L"><input className="input" type="number" min="0" step="any" inputMode="decimal" required value={f.oil} onChange={(e) => set('oil', e.target.value)} /></Field>
            <Field label="Cake gained" unit="kg"><input className="input" type="number" min="0" step="any" inputMode="decimal" required value={f.cake} onChange={(e) => set('cake', e.target.value)} /></Field>
          </div>
          <Field label="Date"><input className="input" type="date" required max={todayStr()} value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>

          {raw > 0 && (
            <div className="kv" style={{ marginBottom: 12 }}>
              <span>This batch gives</span>
              <b>{num((oil / raw) * 100, 1)} L oil and {num((cake / raw) * 100, 0)}% cake per 100 kg</b>
            </div>
          )}
          {raw > 0 && loss > 0 && !warn && <p className="hint">About {num(loss, 0)} kg unaccounted for (moisture and husk).</p>}
          {over && <div className="warn err">Only {num(stock, 1)} kg of {MAT[f.material].raw.toLowerCase()} is in stock. Receive more on the first step.</div>}
          {warn && <div className="warn">{warn}</div>}
          <button className="btn primary big" disabled={!(raw > 0) || over || busy}><Plus size={18} /> Save batch</button>
        </form> : <ViewOnly what="grinding batches" />}

        <div className="card">
          <h2>Grinding batches</h2>
          <p className="sub">Newest first.</p>
          <DataTable ds={ds} empty={<Empty title="No batches yet">Save a batch to see oil and cake figures here.</Empty>}
            actions={!isAdmin ? undefined : (r) => <button className="icon-btn" aria-label="Delete batch" onClick={() => window.confirm('Remove this batch?') && actions.deleteGrinding(r.id)}><Trash2 size={15} /></button>} />
        </div>
      </div>
      <Pager index={1} />
    </>
  );
}
