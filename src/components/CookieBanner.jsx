import { useState } from 'react';
import { Link } from 'react-router-dom';

const KEY = 'rk_cookie_ack';

export default function CookieBanner() {
  const [ack, setAck] = useState(() => localStorage.getItem(KEY) === '1');
  if (ack) return null;

  const accept = () => {
    localStorage.setItem(KEY, '1');
    setAck(true);
  };

  return (
    <div style={{
      position: 'fixed', bottom: 16, right: 16, left: 16, maxWidth: 460, marginLeft: 'auto',
      background: 'var(--forest)', color: '#fff', padding: '12px 16px', borderRadius: 12,
      boxShadow: '0 12px 32px rgba(18, 45, 34, 0.28)', zIndex: 60,
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 13.5,
    }}>
      <span style={{ flex: 1, minWidth: 200 }}>
        We use essential cookies for sign-in sessions. See our{' '}
        <Link to="/privacy" style={{ textDecoration: 'underline', color: 'var(--gold-soft)' }}>Privacy Policy</Link>.
      </span>
      <button className="btn gold sm" onClick={accept}>Got it</button>
    </div>
  );
}
