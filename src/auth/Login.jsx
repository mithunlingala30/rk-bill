import { useEffect, useId, useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { useStore } from '../store/StoreProvider';
import { isConfigured } from '../lib/supabase';
import Particles from '../site/Particles';
import OilDrop from '../site/OilDrop';

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
function strength(p) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++;
  return s;
}
const LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

function Input({ label, type = 'text', value, onChange, error, autoComplete, right, autoFocus }) {
  const id = useId();
  return (
    <div className={`fl ${error ? 'bad' : ''}`}>
      <input id={id} type={type} value={value} placeholder=" " autoComplete={autoComplete} autoFocus={autoFocus}
        aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} onChange={(e) => onChange(e.target.value)} />
      <label htmlFor={id}>{label}</label>
      {right}
      {error && <small id={`${id}-e`} role="alert">{error}</small>}
    </div>
  );
}

export default function Login() {
  const { auth, session, recovery } = useStore();
  const loc = useLocation();
  const [mode, setMode] = useState('signin'); // signin | signup | forgot
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null); // 'confirm' | 'sent' | 'updated'
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const score = useMemo(() => strength(f.password), [f.password]);

  useEffect(() => { setErr(''); setTouched({}); setDone(null); }, [mode]);

  if (session && !recovery) return <Navigate to={loc.state?.from?.startsWith('/app') ? loc.state.from : '/app'} replace />;

  const isRecovery = recovery;
  const errors = {
    name: mode === 'signup' && touched.name && f.name.trim().length < 2 ? 'Please enter your name' : '',
    email: !isRecovery && touched.email && !emailOk(f.email) ? 'Enter a valid email address' : '',
    password: touched.password && (mode === 'signup' || isRecovery) && f.password.length < 8 ? 'Use at least 8 characters'
      : touched.password && mode === 'signin' && !f.password ? 'Enter your password' : '',
  };

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    setErr('');
    if (!isConfigured) { setErr('The app is not connected to Supabase yet. Add your keys to .env.'); return; }
    if (!isRecovery && !emailOk(f.email)) return;
    if (mode === 'signup' && f.name.trim().length < 2) return;
    if (mode !== 'forgot' && !isRecovery && !f.password) return;
    if ((mode === 'signup' || isRecovery) && f.password.length < 8) return;
    setBusy(true);
    try {
      if (isRecovery) {
        const m = await auth.setPassword(f.password);
        if (m) setErr(m); else setDone('updated');
      } else if (mode === 'signin') {
        const m = await auth.signIn(f.email.trim(), f.password);
        if (m) setErr(/invalid login/i.test(m) ? 'That email and password do not match.' : /confirm/i.test(m) ? 'Please confirm your email first. Check your inbox.' : m);
      } else if (mode === 'signup') {
        const r = await auth.signUp(f.email.trim(), f.password, f.name.trim());
        if (r.error) setErr(r.error); else if (r.needsConfirm) setDone('confirm');
      } else {
        const m = await auth.forgot(f.email.trim());
        if (m) setErr(m); else setDone('sent');
      }
    } finally {
      setBusy(false);
    }
  };

  const heading = isRecovery ? ['Set a new password', 'Choose something you have not used before.']
    : mode === 'signup' ? ['Create your account', 'The first account becomes the admin. Others wait for approval.']
    : mode === 'forgot' ? ['Reset your password', 'We will email you a link to set a new one.']
    : ['Welcome back', 'Sign in to run your mill.'];

  return (
    <div className="auth">
      <aside className="auth-art" aria-hidden="true">
        <div className="art-bg" />
        <div className="rays" />
        <Particles count={46} />
        <div className="art-drop"><OilDrop /></div>
        <motion.div className="art-copy" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}>
          <img src="/rk_logo.png" alt="" />
          <h2>Every drop,<br /><em>accounted for.</em></h2>
          <p>Raw material, grinding, bottling and billing in one calm place.</p>
        </motion.div>
      </aside>

      <main className="auth-panel">
        <Link to="/" className="auth-back"><ArrowLeft size={15} /> Back to site</Link>
        <AnimatePresence mode="wait">
          <motion.div key={`${mode}-${isRecovery}-${done}`} className="auth-card"
            initial={{ opacity: 0, y: 18, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
            {done ? (
              <div className="auth-done">
                <span className="done-ic">{done === 'updated' ? <Check size={28} /> : <MailCheck size={28} />}</span>
                <h1>{done === 'confirm' ? 'Check your email' : done === 'sent' ? 'Reset link sent' : 'Password updated'}</h1>
                <p>
                  {done === 'confirm' && <>We sent a confirmation link to <b>{f.email}</b>. Open it, then sign in.</>}
                  {done === 'sent' && <>If <b>{f.email}</b> has an account, a reset link is on its way.</>}
                  {done === 'updated' && 'You are signed in with your new password.'}
                </p>
                {done !== 'updated' && <button className="btn primary big" onClick={() => setMode('signin')}>Back to sign in</button>}
                {done === 'updated' && <Link className="btn primary big" to="/app">Open the app</Link>}
              </div>
            ) : (
              <form onSubmit={submit} noValidate>
                <h1>{heading[0]}</h1>
                <p className="auth-sub">{heading[1]}</p>
                {mode === 'signup' && !isRecovery && <Input label="Full name" value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" autoFocus />}
                {!isRecovery && <Input label="Email" type="email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" autoFocus={mode !== 'signup'} />}
                {mode !== 'forgot' && (
                  <Input label={isRecovery ? 'New password' : 'Password'} type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} error={errors.password}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    right={<button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>} />
                )}
                {(mode === 'signup' || isRecovery) && f.password && (
                  <div className="meter" aria-live="polite">
                    <div>{[1, 2, 3, 4].map((n) => <i key={n} className={score >= n ? `on s${score}` : ''} />)}</div>
                    <span>{LABELS[score]}</span>
                  </div>
                )}
                {mode === 'signin' && !isRecovery && <button type="button" className="linkish" onClick={() => setMode('forgot')}>Forgot password?</button>}
                {err && <div className="auth-err" role="alert">{err}</div>}
                <button className="btn gold big auth-go" disabled={busy}>
                  {busy ? <Loader2 size={18} className="spin" /> : null}
                  {isRecovery ? 'Update password' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
                  {!busy && <ArrowRight size={17} />}
                </button>
                {!isRecovery && (
                  <p className="swap">
                    {mode === 'signin' ? <>New here? <button type="button" onClick={() => setMode('signup')}>Create an account</button></>
                      : <>Already have an account? <button type="button" onClick={() => setMode('signin')}>Sign in</button></>}
                  </p>
                )}
                {!isConfigured && <p className="hint" style={{ textAlign: 'center' }}>Supabase is not configured yet, see <code>.env.example</code>.</p>}
              </form>
            )}
          </motion.div>
        </AnimatePresence>
        <p className="auth-foot">Raadha Krishna Oil Mill</p>
      </main>
    </div>
  );
}
