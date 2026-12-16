import { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { MATERIALS, MAT } from '../config';
import { useStore } from '../store/StoreProvider';
import { DataTable, Empty, ExportButtons, Field, PageHead, Pager, Tile, ViewOnly } from '../components/ui';
import { MaterialComparisonChart, StockDonutChart } from '../components/Charts';
import { intakeDataset, overviewDataset } from '../lib/export/datasets';
import { num, todayStr, inr } from '../lib/format';

export default function Home() {
  const { state, derived: d, actions, isAdmin, busy } = useStore();
  const t = d.totals;
  const [f, setF] = useState({ material: 'groundnut', qty: '', rate: '', supplier: '', date: todayStr() });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    const qty = Number(f.qty);
    if (!(qty > 0)) return;
    const res = await actions.addIntake({ material: f.material, qty, rate: Number(f.rate) || 0, supplier: f.supplier.trim(), date: f.date });
    if (res.ok) setF((p) => ({ ...p, qty: '', rate: '', supplier: '' }));
  };

  const overview = overviewDataset(state, d);
  const intake = intakeDataset(state);
  const empty = !state.intakes.length && !state.grindings.length;
  const groundShare = t.rawReceived ? (t.rawGround / t.rawReceived) * 100 : 0;

  return (
    <>
      <PageHead title="Raw material in, oil out" sub="Everything the mill has taken in, and how much oil it has made from it.">
        <ExportButtons datasets={[overview, intake]} file="RK-Raw-Material" title="Raw material and oil" disabled={empty} />
      </PageHead>

      {empty && (
        <div className="welcome">
          <p><b>Start by adding the raw material you received.</b> Every figure on these screens is worked out from your entries.</p>
        </div>
      )}

      <div className="flow">
        <Tile tone="raw" label="Raw material received" value={num(t.rawReceived, 0)} unit="kg"
          foot={`${num(t.rawStock, 0)} kg still in stock`}>
          <div className="bar"><i style={{ width: `${groundShare}%` }} /><i className="light" style={{ width: `${100 - groundShare}%` }} /></div>
        </Tile>
        <div className="flow-arrow"><ArrowRight /></div>
        <Tile tone="raw" label="Sent for grinding" value={num(t.rawGround, 0)} unit="kg"
          foot={`${num(groundShare, 0)}% of what was received`} />
        <div className="flow-arrow"><ArrowRight /></div>
        <div className="split">
          <Tile tone="oil" label="Oil produced" value={num(t.oilProduced, 0)} unit="L" foot={`${num(t.yieldPer100, 1)} L per 100 kg`} />
          <Tile tone="cake" label="Cake produced" value={num(t.cakeProduced, 0)} unit="kg" foot="By-product" />
        </div>
      </div>

      <div className="mat-grid">
        {MATERIALS.map((m) => {
          const r = d.raw[m.key];
          const o = d.oil[m.key];
          const y = r.ground ? (o.produced / r.ground) * 100 : 0;
          return (
            <div className="mat" key={m.key}>
              <h3><i style={{ background: m.color }} />{m.name}</h3>
              <div className="kv"><span>Received</span><b>{num(r.received, 0)} kg</b></div>
              <div className="kv"><span>In stock</span><b>{num(r.stock, 0)} kg</b></div>
              <div className="kv"><span>Oil produced</span><b>{num(o.produced, 0)} L</b></div>
              <div className="yield">
                Yield {r.ground ? `${num(y, 1)} L per 100 kg` : 'not ground yet'} (usual {m.expected})
                <div className="bar"><i style={{ width: `${Math.min(100, y)}%` }} /><span className="mark" style={{ left: `${m.expected}%` }} /></div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="charts-grid">
        <div className="card">
          <MaterialComparisonChart raw={d.raw} oil={d.oil} />
        </div>
        <div className="card">
          <StockDonutChart totals={t} oil={d.oil} />
        </div>
      </div>

      <div className="grid cols-2">
        {isAdmin ? <form className="card sticky-col" onSubmit={submit}>
          <h2>Receive raw material</h2>
          <p className="sub">Add each delivery as it arrives.</p>
          <div className="chips">
            {MATERIALS.map((m) => (
              <button type="button" key={m.key} className={`chip ${f.material === m.key ? 'on' : ''}`} onClick={() => set('material', m.key)}>
                <i style={{ background: m.color }} />{m.name}
              </button>
            ))}
          </div>
          <p className="hint">{MAT[f.material].raw}</p>
          <div className="row2">
            <Field label="Quantity" unit="kg"><input className="input" type="number" min="0" step="any" inputMode="decimal" required value={f.qty} onChange={(e) => set('qty', e.target.value)} /></Field>
            <Field label="Rate (optional)" unit="₹/kg"><input className="input" type="number" min="0" step="any" inputMode="decimal" value={f.rate} onChange={(e) => set('rate', e.target.value)} /></Field>
          </div>
          <Field label="Supplier (optional)"><input className="input" value={f.supplier} onChange={(e) => set('supplier', e.target.value)} /></Field>
          <Field label="Date"><input className="input" type="date" required max={todayStr()} value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
          <button className="btn primary big" disabled={busy}><Plus size={18} /> Add raw material</button>
        </form> : <ViewOnly what="raw material deliveries" />}

        <div className="card">
          <h2>Received so far</h2>
          <p className="sub">{state.intakes.length ? `${state.intakes.length} deliveries, ${inr(intake.rows.reduce((a, r) => a + r.amount, 0))} spent` : 'Deliveries you add will appear here.'}</p>
          <DataTable ds={intake} empty={<Empty title="No raw material yet">Add your first delivery using the form.</Empty>}
            actions={!isAdmin ? undefined : (r) => <button className="icon-btn" aria-label="Delete entry" onClick={() => window.confirm('Remove this delivery?') && actions.deleteIntake(r.id)}><Trash2 size={15} /></button>} />
        </div>
      </div>
      <Pager index={0} />
    </>
  );
}
