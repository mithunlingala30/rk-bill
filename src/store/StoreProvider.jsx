import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { derive, validate } from '../lib/calc';
import { supabase, isConfigured } from '../lib/supabase';
import { makeApi, friendlyError } from '../lib/api';
import { BUSINESS, defaultPrices } from '../config';
import { uid } from '../lib/format';

const Ctx = createContext(null);
const api = isConfigured ? makeApi(supabase) : null;
const EMPTY = { business: { ...BUSINESS }, gstRate: 0, prices: defaultPrices(), intakes: [], grindings: [], bottlings: [], invoices: [] };

export function StoreProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(null);
  const [phase, setPhase] = useState(isConfigured ? 'boot' : 'setup'); // boot | signedOut | pending | loading | ready | error | setup
  const [loadError, setLoadError] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [state, setState] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const ref = useRef(EMPTY);

  const notify = useCallback((msg, tone = 'ok') => setToast({ msg, tone, id: uid() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- session ----
  useEffect(() => {
    if (!isConfigured) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s ?? null); // no awaits in here, on purpose
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const loadData = useCallback(async (initial) => {
    try {
      if (initial) setPhase('loading');
      const next = await api.fetchAll();
      ref.current = next;
      setState(next);
      setPhase('ready');
    } catch (e) {
      if (initial) { setLoadError(friendlyError(e)); setPhase('error'); } else notify(friendlyError(e), 'error');
    }
  }, [notify]);

  const bootstrap = useCallback(async () => {
    try {
      setPhase('boot');
      const p = await api.getProfile(session.user.id);
      setProfile(p);
      if (!p || !p.active) { setPhase('pending'); return; }
      await loadData(true);
    } catch (e) {
      setLoadError(friendlyError(e));
      setPhase('error');
    }
  }, [session, loadData]);

  const userId = session?.user?.id;
  useEffect(() => {
    if (!isConfigured || session === undefined) return;
    if (!session) { setPhase('signedOut'); setProfile(null); ref.current = EMPTY; setState(EMPTY); return; }
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, session === undefined]);

  // keep several devices in step: refresh when the tab becomes visible again
  useEffect(() => {
    if (phase !== 'ready') return undefined;
    const h = () => document.visibilityState === 'visible' && loadData(false);
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [phase, loadData]);

  // ---- auth actions (return an error message or null) ----
  const auth = useMemo(() => ({
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    },
    signUp: async (email, password, fullName) => {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/login` } });
      if (error) return { error: error.message };
      return { needsConfirm: !data.session };
    },
    forgot: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` });
      return error ? error.message : null;
    },
    setPassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setRecovery(false);
      return error ? error.message : null;
    },
    signOut: async () => { await supabase.auth.signOut(); },
    recheck: bootstrap,
  }), [bootstrap]);

  // ---- data actions ----
  const run = useCallback(async (fn, okMsg) => {
    setBusy(true);
    try {
      const data = await fn();
      await loadData(false);
      if (okMsg) notify(okMsg);
      return { ok: true, data };
    } catch (e) {
      notify(friendlyError(e), 'error');
      return { ok: false, error: friendlyError(e) };
    } finally {
      setBusy(false);
    }
  }, [loadData, notify]);

  // quick local check for a friendly message; the database enforces the same rule
  const pre = useCallback((mutate) => {
    const err = validate(mutate(ref.current));
    if (err) { notify(err, 'error'); return false; }
    return true;
  }, [notify]);

  const actions = useMemo(() => ({
    addIntake: (i) => run(() => api.addIntake(i), 'Raw material added'),
    deleteIntake: (id) => (pre((s) => ({ ...s, intakes: s.intakes.filter((x) => x.id !== id) })) ? run(() => api.deleteIntake(id), 'Entry removed') : { ok: false }),
    addGrinding: (g) => (pre((s) => ({ ...s, grindings: [g, ...s.grindings] })) ? run(() => api.addGrinding(g), 'Grinding batch saved') : { ok: false }),
    deleteGrinding: (id) => (pre((s) => ({ ...s, grindings: s.grindings.filter((x) => x.id !== id) })) ? run(() => api.deleteGrinding(id), 'Batch removed') : { ok: false }),
    addBottling: (b) => (pre((s) => ({ ...s, bottlings: [b, ...s.bottlings] })) ? run(() => api.addBottling(b), 'Bottling saved') : { ok: false }),
    deleteBottling: (id) => (pre((s) => ({ ...s, bottlings: s.bottlings.filter((x) => x.id !== id) })) ? run(() => api.deleteBottling(id), 'Bottling removed') : { ok: false }),
    createInvoice: async (inv) => {
      const r = await run(() => api.createBill(inv));
      return r.ok ? r.data : null;
    },
    setInvoiceStatus: (id, status) => run(() => api.setBillStatus(id, status),
      status === 'paid' ? 'Marked as paid' : 'Invoice cancelled, stock returned'),
    savePrices: (prices) => run(() => api.savePrices(prices), 'Prices saved'),
    saveBusiness: (business, gstRate) => run(() => api.saveBusiness(business, gstRate), 'Details saved'),
    listTeam: () => api.listProfiles(),
    updateMember: async (id, patch) => {
      try { await api.updateProfile(id, patch); notify('Team updated'); return true; } catch (e) { notify(friendlyError(e), 'error'); return false; }
    },
  }), [run, pre, notify]);

  const derived = useMemo(() => derive(state), [state]);
  const value = useMemo(() => ({
    state, derived, actions, toast, notify, busy, phase, loadError, recovery, auth, profile,
    session, userId, isAdmin: profile?.role === 'admin' && profile?.active, retry: () => loadData(true),
  }), [state, derived, actions, toast, notify, busy, phase, loadError, recovery, auth, profile, session, userId, loadData]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
