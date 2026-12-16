import { BUSINESS, defaultPrices } from '../config';

const PAGE = 1000;
const skey = (n) => String(Number(n));
const n3 = (v) => Math.round(Number(v) * 1000) / 1000;

export const mapIntake = (r) => ({ id: r.id, date: r.date, material: r.material, qty: Number(r.qty), rate: Number(r.rate), supplier: r.supplier || '' });
export const mapGrinding = (r) => ({ id: r.id, date: r.date, material: r.material, raw: Number(r.raw), oil: Number(r.oil), cake: Number(r.cake) });
export const mapBottling = (r) => {
  const counts = {};
  let litres = 0;
  for (const l of r.bottling_lines || []) {
    counts[skey(l.size)] = l.bottles;
    litres += l.bottles * Number(l.size);
  }
  return { id: r.id, date: r.date, oil: r.oil, counts, litres: n3(litres) };
};
export const mapBill = (b) => ({
  id: b.id, no: Number(b.bill_no), date: b.bill_date, createdBy: b.created_by,
  customer: { name: b.customer_name, phone: b.customer_phone || '' },
  gstRate: Number(b.gst_rate), discount: Number(b.discount), subtotal: Number(b.subtotal),
  gst: Number(b.gst), total: Number(b.total), method: b.method, status: b.status,
  items: [...(b.bill_items || [])].sort((a, c) => a.line_no - c.line_no).map((i) => ({
    key: i.kind === 'bottle' ? `b:${i.oil}:${skey(i.size)}` : `c:${i.oil}`,
    kind: i.kind, oil: i.oil, size: i.size == null ? null : skey(i.size),
    name: i.name, unit: i.unit, qty: Number(i.qty), rate: Number(i.rate),
  })),
});

/** All database calls in one place. `sb` is a supabase-js client. */
export function makeApi(sb) {
  const must = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  // Reads every row, page by page, so the 1000-row API limit never hides data.
  async function all(table, select, order) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      let q = sb.from(table).select(select);
      for (const [col, asc] of order) q = q.order(col, { ascending: asc });
      const data = must(await q.range(from, from + PAGE - 1));
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  }

  return {
    async getProfile(uid) {
      return must(await sb.from('profiles').select('*').eq('id', uid).maybeSingle());
    },

    async fetchAll() {
      const [settings, intakes, grindings, bottlings, bills] = await Promise.all([
        sb.from('app_settings').select('*').eq('id', 1).maybeSingle().then(must),
        all('intakes', '*', [['date', false], ['created_at', false], ['id', true]]),
        all('grindings', '*', [['date', false], ['created_at', false], ['id', true]]),
        all('bottlings', '*, bottling_lines(*)', [['date', false], ['created_at', false], ['id', true]]),
        all('bills', '*, bill_items(*)', [['bill_no', false]]),
      ]);
      return {
        business: { ...BUSINESS, ...(settings?.business || {}) },
        gstRate: Number(settings?.gst_rate || 0),
        prices: settings?.prices || defaultPrices(),
        intakes: intakes.map(mapIntake),
        grindings: grindings.map(mapGrinding),
        bottlings: bottlings.map(mapBottling),
        invoices: bills.map(mapBill),
      };
    },

    addIntake: async (i) => must(await sb.from('intakes').insert({ date: i.date, material: i.material, qty: i.qty, rate: i.rate || 0, supplier: i.supplier || '' })),
    deleteIntake: async (id) => must(await sb.from('intakes').delete().eq('id', id)),
    addGrinding: async (g) => must(await sb.from('grindings').insert({ date: g.date, material: g.material, raw: g.raw, oil: g.oil, cake: g.cake })),
    deleteGrinding: async (id) => must(await sb.from('grindings').delete().eq('id', id)),
    addBottling: async (b) => must(await sb.rpc('create_bottling', {
      p_date: b.date, p_oil: b.oil,
      p_lines: Object.entries(b.counts).filter(([, n]) => n > 0).map(([size, bottles]) => ({ size: Number(size), bottles })),
    })),
    deleteBottling: async (id) => must(await sb.from('bottlings').delete().eq('id', id)),

    async createBill(inv) {
      const data = must(await sb.rpc('create_bill', {
        p_customer_name: inv.customer.name, p_customer_phone: inv.customer.phone,
        p_discount: inv.discount, p_gst_rate: inv.gstRate, p_method: inv.method,
        p_items: inv.items.map((i) => ({ kind: i.kind, oil: i.oil, size: i.size == null ? null : Number(i.size), name: i.name, qty: i.qty, rate: i.rate })),
      }));
      return mapBill(data);
    },
    setBillStatus: async (id, status) => must(await sb.rpc('set_bill_status', { p_id: id, p_status: status })),

    savePrices: async (prices) => must(await sb.from('app_settings').upsert({ id: 1, prices, updated_at: new Date().toISOString() })),
    saveBusiness: async (business, gstRate) => must(await sb.from('app_settings').upsert({ id: 1, business, gst_rate: gstRate, updated_at: new Date().toISOString() })),

    listProfiles: async () => must(await sb.from('profiles').select('*').order('created_at')),
    updateProfile: async (id, patch) => must(await sb.from('profiles').update(patch).eq('id', id)),
  };
}

export function friendlyError(e) {
  const m = e?.message || String(e);
  if (/row-level security|permission denied/i.test(m)) return 'Only an admin can do that.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'No connection. Please check your internet and try again.';
  return m;
}
