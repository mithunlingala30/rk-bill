import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileSpreadsheet, FileText, MessageCircle, Minus, Plus, Receipt, X } from 'lucide-react';
import { MATERIALS, PAYMENT_METHODS } from '../config';
import { useStore } from '../store/StoreProvider';
import { Field, Modal, PageHead, Pager } from '../components/ui';
import { priceInvoice, sellableItems } from '../lib/calc';
import { inr, num, invLabel } from '../lib/format';
import { downloadInvoicePdf } from '../lib/export/pdf';
import { downloadInvoiceXlsx } from '../lib/export/excel';

export default function Billing() {
  const { state, derived: d, actions, notify, busy } = useStore();
  const [filter, setFilter] = useState('all');
  const [cart, setCart] = useState([]);
  const [cust, setCust] = useState({ name: '', phone: '' });
  const [method, setMethod] = useState('Cash');
  const [discount, setDiscount] = useState('');
  const [gstRate, setGstRate] = useState(String(state.gstRate ?? 0));
  const [done, setDone] = useState(null);

  const items = useMemo(() => sellableItems(state, d), [state, d]);
  const shown = items.filter((i) => i.stock > 0 && (filter === 'all' || i.oil === filter));
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
  const customers = useMemo(() => {
    const m = new Map();
    state.invoices.forEach((i) => i.customer.name !== 'Walk-in customer' && !m.has(i.customer.name) && m.set(i.customer.name, i.customer.phone));
    return m;
  }, [state.invoices]);

  const add = (it) => setCart((c) => {
    const ex = c.find((l) => l.key === it.key);
    if (ex) return c.map((l) => (l.key === it.key ? { ...l, qty: Math.min(it.stock, l.qty + 1) } : l));
    return [...c, { key: it.key, kind: it.kind, oil: it.oil, size: it.size, name: it.name, unit: it.unit, qty: 1, rate: it.price }];
  });
  const patch = (key, p) => setCart((c) => c.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const remove = (key) => setCart((c) => c.filter((l) => l.key !== key));

  const lines = cart.map((l) => ({ ...l, qty: Number(l.qty) || 0, rate: Number(l.rate) || 0 }));
  const price = priceInvoice(lines, discount, gstRate);
  const overStock = lines.find((l) => l.qty > byKey[l.key].stock + 0.0005);
  const valid = lines.length && lines.every((l) => l.qty > 0) && !overStock;

  const onName = (v) => setCust({ name: v, phone: customers.has(v) ? customers.get(v) || '' : cust.phone });

  const create = async () => {
    if (!valid) return;
    const inv = await actions.createInvoice({
      customer: { name: cust.name.trim() || 'Walk-in customer', phone: cust.phone.trim() },
      items: lines, gstRate: Number(gstRate) || 0, ...price, method, status: method === 'Credit' ? 'pending' : 'paid',
    });
    if (inv) {
      setDone(inv);
      setCart([]); setCust({ name: '', phone: '' }); setDiscount(''); setMethod('Cash');
    }
  };

  const wa = (inv) => {
    const phone = (inv.customer.phone || '').replace(/\D/g, '');
    const msg = [`*${state.business.name}*`, `Invoice ${invLabel(inv.no)}`, '',
      ...inv.items.map((i) => `${i.name} x ${i.qty} = ${inr(i.qty * i.rate)}`), '', `Total: ${inr(inv.total)}`, 'Thank you!'].join('\n');
    window.open(`https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };
  const run = async (fn) => { try { await fn(); } catch (e) { console.error(e); notify('Could not create the file', 'error'); } };

  const cartCount = lines.reduce((a, l) => a + (l.kind === 'bottle' ? l.qty : 1), 0);

  return (
    <>
      <PageHead title="Billing" sub="Pick what the customer is buying from your finished stock. Stock reduces when the invoice is created." />
      <div className="grid cols-billing">
        <div className="card">
          <div className="chips">
            <button className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>All</button>
            {MATERIALS.map((m) => (
              <button key={m.key} className={`chip ${filter === m.key ? 'on' : ''}`} onClick={() => setFilter(m.key)}><i style={{ background: m.color }} />{m.name}</button>
            ))}
          </div>
          {!shown.length && (
            <div className="empty"><b>Nothing to sell here</b>Fill bottles on the Bottling step, or choose another oil.</div>
          )}
          <div className="items">
            {shown.map((it) => (
              <button key={it.key} className="item" onClick={() => add(it)}>
                <b>{it.name}</b>
                <span className="p">{inr(it.price).replace('.00', '')}<small> / {it.unit}</small></span>
                <small className={it.stock > 0 && it.stock <= 10 ? 'low' : ''}>{it.stock > 0 ? `${num(it.stock, it.kind === 'cake' ? 1 : 0)} ${it.unit === 'kg' ? 'kg' : 'in stock'}${it.kind === 'cake' ? ' in stock' : ''}` : ''}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="card sticky-col" id="cart">
          <h2>Bill</h2>
          <p className="sub">{lines.length ? `${lines.length} item${lines.length > 1 ? 's' : ''}` : 'Tap items to add them.'}</p>
          <div className="row2">
            <Field label="Customer"><input className="input" list="custs" placeholder="Walk-in customer" value={cust.name} onChange={(e) => onName(e.target.value)} /></Field>
            <Field label="Mobile"><input className="input" inputMode="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} /></Field>
          </div>
          <datalist id="custs">{[...customers.keys()].map((n) => <option key={n} value={n} />)}</datalist>

          {cart.map((l) => (
            <div className="cart-line" key={l.key}>
              <div><b>{l.name}</b><small>{l.unit === 'kg' ? 'per kg' : 'per bottle'}, {num(byKey[l.key].stock, 1)} available</small></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {l.kind === 'bottle' && <button className="icon-btn" style={{ width: 22, height: 36, borderRadius: 6 }} aria-label="Fewer" onClick={() => patch(l.key, { qty: Math.max(1, (Number(l.qty) || 1) - 1) })}><Minus size={12} /></button>}
                <input className="input" style={{ minWidth: 0 }} type="number" min="0" step={l.kind === 'bottle' ? 1 : 'any'} inputMode="decimal" aria-label={`${l.name} quantity`} value={l.qty} onChange={(e) => patch(l.key, { qty: e.target.value })} />
              </div>
              <input className="input" type="number" min="0" step="any" inputMode="decimal" aria-label={`${l.name} rate`} value={l.rate} onChange={(e) => patch(l.key, { rate: e.target.value })} />
              <button className="icon-btn" aria-label={`Remove ${l.name}`} onClick={() => remove(l.key)}><X size={15} /></button>
            </div>
          ))}
          {!!cart.length && <p className="hint" style={{ marginTop: 6 }}>Quantity and rate can be edited for each item.</p>}
          {overStock && <div className="warn err">Only {num(byKey[overStock.key].stock, 1)} of {overStock.name} in stock.</div>}

          <div className="totals">
            <div className="row2" style={{ marginTop: 6 }}>
              <Field label="Discount" unit="₹"><input className="input" type="number" min="0" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
              <Field label="GST" unit="%"><input className="input" type="number" min="0" step="any" inputMode="decimal" value={gstRate} onChange={(e) => setGstRate(e.target.value)} /></Field>
            </div>
            <div className="kv"><span>Subtotal</span><b>{inr(price.subtotal)}</b></div>
            {price.discount > 0 && <div className="kv"><span>Discount</span><b>- {inr(price.discount)}</b></div>}
            {price.gst > 0 && <div className="kv"><span>GST</span><b>{inr(price.gst)}</b></div>}
            <div className="grand"><span>Total</span><b>{inr(price.total)}</b></div>
            <div className="seg" role="group" aria-label="Payment method" style={{ marginBottom: 14 }}>
              {PAYMENT_METHODS.map((m) => <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{m}</button>)}
            </div>
            {method === 'Credit' && <p className="hint">Credit bills are saved as pending until you mark them paid.</p>}
            <button className="btn primary big" disabled={!valid || busy} onClick={create}><Receipt size={18} /> Create invoice</button>
          </div>
        </div>
      </div>
      {!!cart.length && (
        <button className="mobile-bar" onClick={() => document.getElementById('cart').scrollIntoView({ behavior: 'smooth' })}>
          <span>{cartCount} in bill</span><b>{inr(price.total)}</b>
        </button>
      )}

      {done && (
        <Modal title={`Invoice ${invLabel(done.no)} created`} onClose={() => setDone(null)}>
          <p style={{ marginTop: 0 }}>{done.customer.name}: <b>{inr(done.total)}</b> ({done.method}, {done.status}). Stock has been updated.</p>
          <div className="actions" style={{ marginBottom: 16 }}>
            <button className="btn primary" onClick={() => run(() => downloadInvoicePdf(done, state.business))}><FileText size={16} /> PDF</button>
            <button className="btn" onClick={() => run(() => downloadInvoiceXlsx(done, state.business))}><FileSpreadsheet size={16} /> Excel</button>
            {done.customer.phone && <button className="btn" onClick={() => wa(done)}><MessageCircle size={16} /> WhatsApp</button>}
          </div>
          <div className="actions">
            <button className="btn" onClick={() => setDone(null)}>New bill</button>
            <Link className="btn gold" to="/app/invoices">See all invoices</Link>
          </div>
        </Modal>
      )}
      <Pager index={3} />
    </>
  );
}
