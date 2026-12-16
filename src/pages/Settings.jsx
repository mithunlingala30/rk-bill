import { useEffect, useState } from 'react';
import { MATERIALS, SIZES } from '../config';
import { useStore } from '../store/StoreProvider';
import { Field, PageHead } from '../components/ui';

export default function Settings() {
  const { state, actions, isAdmin, busy, userId } = useStore();
  const [team, setTeam] = useState([]);
  useEffect(() => { if (isAdmin) actions.listTeam().then(setTeam).catch(() => {}); }, [isAdmin, actions]);
  const patchMember = async (id, patch) => {
    if (await actions.updateMember(id, patch)) setTeam((t) => t.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };
  const [biz, setBiz] = useState(state.business);
  const [gst, setGst] = useState(String(state.gstRate ?? 0));
  const [prices, setPrices] = useState(state.prices);
  const setP = (kind, oil, size, v) => setPrices((p) => ({
    ...p, [kind]: { ...p[kind], [oil]: kind === 'cake' ? Number(v) || 0 : { ...p[kind][oil], [size]: Number(v) || 0 } },
  }));
  const text = (k, label) => <Field label={label}><input className="input" value={biz[k] || ''} onChange={(e) => setBiz({ ...biz, [k]: e.target.value })} /></Field>;

  return (
    <>
      <PageHead title="Settings" sub={isAdmin ? 'Business details shown on invoices, your selling prices and your team.' : 'Only the admin can change these. You can see them here.'} />
      <div className="grid" style={{ gap: 16 }}>
        <div className="card">
          <h2>Business details</h2>
          <p className="sub">These appear at the top of every invoice and report.</p>
          <div className="row2">{text('name', 'Business name')}{text('owner', 'Owner')}</div>
          <div className="row2">{text('phone', 'Phone')}{text('email', 'Email')}</div>
          {text('address', 'Address')}
          <div className="row2">{text('gstin', 'GSTIN (if registered)')}{text('state', 'State')}</div>
          <Field label="Default GST on invoices" unit="%"><input className="input" type="number" min="0" step="any" value={gst} onChange={(e) => setGst(e.target.value)} /></Field>
          <button className="btn primary" disabled={!isAdmin || busy} onClick={() => actions.saveBusiness(biz, Number(gst) || 0)}>Save details</button>
        </div>

        <div className="card">
          <h2>Selling prices</h2>
          <p className="sub">Bottle prices are per bottle. Cake is per kg. You can still change a rate on any bill.</p>
          <div className="pricegrid">
            <table>
              <thead><tr><th>Oil</th>{SIZES.map((s) => <th key={s.key}>{s.label} (₹)</th>)}<th>Cake (₹/kg)</th></tr></thead>
              <tbody>
                {MATERIALS.map((m) => (
                  <tr key={m.key}>
                    <td><b>{m.oil}</b></td>
                    {SIZES.map((s) => <td key={s.key}><input className="input" type="number" min="0" step="any" aria-label={`${m.oil} ${s.label} price`} value={prices.bottle[m.key][s.key]} onChange={(e) => setP('bottle', m.key, s.key, e.target.value)} /></td>)}
                    <td><input className="input" type="number" min="0" step="any" aria-label={`${m.cake} price`} value={prices.cake[m.key]} onChange={(e) => setP('cake', m.key, null, e.target.value)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn primary" style={{ marginTop: 14 }} disabled={!isAdmin || busy} onClick={() => actions.savePrices(prices)}>Save prices</button>
        </div>

        {isAdmin && (
          <div className="card">
            <h2>Team</h2>
            <p className="sub">New people sign up themselves, then wait here for you to approve them.</p>
            <div className="table-wrap">
              <table className="dt">
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th></tr></thead>
                <tbody>
                  {team.map((m) => (
                    <tr key={m.id}>
                      <td>{m.full_name || '-'}{m.id === userId && ' (you)'}</td>
                      <td>{m.email}</td>
                      <td>
                        <select className="input" style={{ minHeight: 34, padding: '4px 8px', width: 110 }} value={m.role} disabled={m.id === userId}
                          aria-label={`Role for ${m.email}`} onChange={(e) => patchMember(m.id, { role: e.target.value })}>
                          <option value="staff">Staff</option><option value="admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        <button className={`btn sm ${m.active ? '' : 'gold'}`} disabled={m.id === userId} onClick={() => patchMember(m.id, { active: !m.active })}>
                          {m.active ? 'Approved, tap to disable' : 'Waiting, tap to approve'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
