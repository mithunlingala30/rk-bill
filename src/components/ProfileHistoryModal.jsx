import { useState } from 'react';
import { Link } from 'react-router-dom';
import { History, LogOut, Settings } from 'lucide-react';
import { useStore } from '../store/StoreProvider';

export default function ProfileHistory() {
  const { profile, isAdmin, auth } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const initial = (profile?.full_name || profile?.email || '?').slice(0, 1).toUpperCase();

  return (
    <div className="top-profile-wrap">
      <button
        type="button"
        className="top-profile-btn"
        onClick={() => setMenuOpen((o) => !o)}
        aria-expanded={menuOpen}
        aria-label="Profile and history"
      >
        <span className="avatar">{initial}</span>
        <span className="top-profile-name">{profile?.full_name || 'Profile'}</span>
      </button>

      {menuOpen && (
        <div className="top-profile-pop" role="menu">
          <div className="top-profile-head">
            <b>{profile?.full_name || 'Account'}</b>
            <small>{profile?.email || (isAdmin ? 'Admin' : 'Staff')}</small>
          </div>
          <Link to="/app/history" role="menuitem" onClick={() => setMenuOpen(false)}>
            <History size={16} /> <span>History</span>
          </Link>
          <Link to="/app/settings" role="menuitem" onClick={() => setMenuOpen(false)}>
            <Settings size={16} /> <span>Settings</span>
          </Link>
          <button type="button" role="menuitem" className="danger" onClick={() => { setMenuOpen(false); auth.signOut(); }}>
            <LogOut size={16} /> <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
