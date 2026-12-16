import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store/StoreProvider';
import { Clock, DatabaseZap, LogOut, RefreshCw, TriangleAlert } from 'lucide-react';

export function Splash({ text = 'Opening your mill…' }) {
  return (
    <div className="splash" role="status" aria-live="polite">
      <img src="/rk_logo.png" alt="" />
      <div className="splash-bar"><i /></div>
      {text && <p>{text}</p>}
    </div>
  );
}

function Notice({ icon: Icon, title, children, actions }) {
  return (
    <div className="notice-wrap">
      <div className="notice">
        <span className="notice-ic"><Icon size={26} /></span>
        <h1>{title}</h1>
        <div className="notice-body">{children}</div>
        <div className="actions" style={{ justifyContent: 'center' }}>{actions}</div>
      </div>
    </div>
  );
}

/** Lets people into /app only when they are signed in and approved. */
export default function Gate({ children }) {
  const { phase, auth, profile, loadError, retry } = useStore();
  const loc = useLocation();

  if (phase === 'setup') {
    return (
      <Notice icon={DatabaseZap} title="Connect your Supabase project">
        <p>Add your project keys to a <code>.env</code> file (see <code>.env.example</code>), then restart the app.</p>
        <pre>VITE_SUPABASE_URL=https://xxxx.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=your-anon-key</pre>
      </Notice>
    );
  }
  if (phase === 'boot' || phase === 'loading') return <Splash text={phase === 'loading' ? 'Loading your mill data…' : 'Opening your mill…'} />;
  if (phase === 'signedOut') return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (phase === 'pending') {
    return (
      <Notice icon={Clock} title="Waiting for approval"
        actions={<>
          <button className="btn primary" onClick={auth.recheck}><RefreshCw size={16} /> Check again</button>
          <button className="btn" onClick={auth.signOut}><LogOut size={16} /> Sign out</button>
        </>}>
        <p>Your account <b>{profile?.email}</b> is created. The mill admin needs to approve it before you can see any data.</p>
      </Notice>
    );
  }
  if (phase === 'error') {
    return (
      <Notice icon={TriangleAlert} title="Could not load your data"
        actions={<><button className="btn primary" onClick={retry}><RefreshCw size={16} /> Try again</button><button className="btn" onClick={auth.signOut}>Sign out</button></>}>
        <p>{loadError || 'Something went wrong.'}</p>
        <p className="hint">If this is a new project, make sure you ran <code>supabase/schema.sql</code> in the SQL Editor.</p>
      </Notice>
    );
  }
  return children;
}
