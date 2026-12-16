import { Link } from 'react-router-dom';

function LegalShell({ title, updated, children }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '40px 20px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }} className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
          <Link to="/" className="btn sm">← Back to home</Link>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>Raadha Krishna Oil Mill</span>
        </div>
        <h1 style={{ fontSize: 28, marginBottom: 4 }}>{title}</h1>
        {updated && <p className="sub">Last updated: {updated}</p>}
        <div style={{ display: 'grid', gap: 12, lineHeight: 1.65 }}>{children}</div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="December 2026">
      <p>Raadha Krishna Oil Mill respects your privacy. We only collect the account and operational data needed to run your mill production, inventory, and billing workflows.</p>
      <p><b>Data we store:</b> Account email, display name, and the raw material, grinding, bottling, and invoice records you enter.</p>
      <p><b>Cookies &amp; local storage:</b> Used strictly for authentication sessions and UI preferences. We do not sell or share your data with third-party advertisers.</p>
      <p><b>Contact:</b> For data export or deletion requests, contact your mill administrator.</p>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="Terms &amp; Conditions" updated="December 2026">
      <p>By accessing Raadha Krishna Oil Mill, you agree to use the platform solely for authorized mill operations, inventory tracking, and billing.</p>
      <p><b>Account responsibility:</b> Keep your login credentials secure. Administrators are responsible for managing staff access and verifying exported financial records.</p>
      <p><b>Availability:</b> We strive for uninterrupted service, but recommend exporting regular Excel/PDF backups of your billing records.</p>
    </LegalShell>
  );
}

export function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg)', padding: 20 }}>
      <div className="card" style={{ maxWidth: 440, textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48, fontWeight: 700, fontFamily: 'var(--font-display)', color: 'var(--forest)', lineHeight: 1 }}>404</div>
        <h1 style={{ fontSize: 22, marginTop: 8 }}>Page not found</h1>
        <p className="sub" style={{ marginTop: 6 }}>The page you’re looking for doesn’t exist or has been moved.</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
          <Link to="/" className="btn primary">Go home</Link>
          <Link to="/app" className="btn">Open dashboard</Link>
        </div>
      </div>
    </div>
  );
}
