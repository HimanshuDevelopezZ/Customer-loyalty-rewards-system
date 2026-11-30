import { useEffect, useState } from 'react';
import { LogOut, PackageCheck, ShieldCheck, User } from 'lucide-react';
import { apiRequest, getToken, setToken } from './api.js';
import { AuthView } from './components/AuthView.jsx';
import { CustomerPortal } from './components/CustomerPortal.jsx';
import { OwnerDashboard } from './components/OwnerDashboard.jsx';
import { Toast } from './components/Toast.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [toast, setToast] = useState(null);

  function notify(message, type = 'success') {
    setToast({ message, type });
    window.clearTimeout(window.__boxperkToastTimer);
    window.__boxperkToastTimer = window.setTimeout(() => setToast(null), 4200);
  }

  useEffect(() => {
    async function restoreSession() {
      if (!getToken()) {
        setBooting(false);
        return;
      }
      try {
        const data = await apiRequest('/auth/me');
        setUser(data.user);
      } catch {
        setToken(null);
      } finally {
        setBooting(false);
      }
    }
    restoreSession();
  }, []);

  function handleLogout() {
    setToken(null);
    setUser(null);
    notify('Signed out.');
  }

  if (booting) {
    return (
      <div className="app-shell" style={{ textAlign: 'center', paddingTop: '20vh', color: 'var(--text-secondary)' }}>
        Loading BoxPerk...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
        <AuthView onAuthSuccess={setUser} notify={notify} />
      </>
    );
  }

  return (
    <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <div className="app-shell">
        <header
          className="neu-card animate-fade-up"
          style={{
            padding: '1rem 1.45rem',
            marginBottom: '1.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <div
              className="neu-pill neu-brand-badge"
              style={{
                width: 42,
                height: 42,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PackageCheck size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>BoxPerk</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {user.role === 'owner' ? 'Factory Owner Console' : 'Customer Loyalty Portal'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div
              className="neu-inset"
              style={{
                padding: '0.45rem 0.9rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.84rem',
                fontWeight: 600,
                background: 'linear-gradient(135deg, rgba(219, 234, 254, 0.7), rgba(254, 240, 138, 0.55))',
              }}
            >
              {user.role === 'owner' ? <ShieldCheck size={15} color="var(--accent)" /> : <User size={15} color="var(--accent)" />}
              <span>{user.name}</span>
            </div>
            <button type="button" className="neu-btn neu-btn-sm neu-btn-yellow" onClick={handleLogout}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </header>

        {user.role === 'owner' ? (
          <OwnerDashboard notify={notify} />
        ) : (
          <CustomerPortal user={user} onUserUpdate={setUser} notify={notify} />
        )}
      </div>
    </>
  );
}
