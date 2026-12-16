const inrFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFmt = (d) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: d });

export const inr = (v) => `₹${inrFmt.format(Number(v) || 0)}`;
export const inrPlain = (v) => `Rs. ${inrFmt.format(Number(v) || 0)}`; // PDF-safe
export const num = (v, d = 1) => numFmt(d).format(Number(v) || 0);
export const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

export const todayStr = () => toDateStr(new Date());
export const toDateStr = (d) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
export const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
export const parseDate = (s) => (s instanceof Date ? s : new Date(s.length === 10 ? `${s}T00:00:00` : s));
export const fmtDate = (s) =>
  parseDate(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtDateTime = (s) =>
  parseDate(s).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const invLabel = (no) => `RK${no}`;
