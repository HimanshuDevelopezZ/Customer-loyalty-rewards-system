import { useState } from 'react';
import { PackageCheck, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import { apiRequest, setToken } from '../api.js';

export function AuthView({ onAuthSuccess, notify }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const data = await apiRequest(endpoint, { method: 'POST', body: payload });
      setToken(data.token);
      onAuthSuccess(data.user);
      notify(`Welcome, ${data.user.name}!`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role) {
    setMode('login');
    if (role === 'owner') {
      setEmail('owner@boxperk.io');
      setPassword('OwnerPass123!');
    } else {
      setEmail('customer@boxperk.io');
      setPassword('Customer123!');
    }
  }

  return (
    <div
      className="app-shell"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div className="neu-card animate-scale-in" style={{ width: '100%', maxWidth: 460, padding: '2.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.5rem' }}>
          <div
            className="neu-pill neu-brand-badge"
            style={{
              width: 48,
              height: 48,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PackageCheck size={24} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              BoxPerk
            </h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Factory Loyalty &amp; Box Verification
            </p>
          </div>
        </div>

        <div className="neu-tabs" style={{ width: '100%', marginBottom: '1.5rem' }}>
          <button
            type="button"
            className={`neu-tab ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`neu-tab ${mode === 'register' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setMode('register')}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
          {mode === 'register' && (
            <div className="animate-fade-up">
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Full Name
              </label>
              <input
                className="neu-input"
                type="text"
                placeholder="Himanshu"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
              Email Address
            </label>
            <input
              className="neu-input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
              Password
            </label>
            <input
              className="neu-input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="neu-btn neu-btn-primary"
            disabled={loading}
            style={{ marginTop: '0.35rem', width: '100%' }}
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Customer Account'}
            <ArrowRight size={17} />
          </button>
        </form>

        <div
          className="neu-inset"
          style={{ marginTop: '1.6rem', padding: '1rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}
        >
          <div style={{ fontWeight: 700, marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Sparkles size={15} color="var(--accent)" /> Quick Demo Credentials
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" className="neu-btn neu-btn-sm neu-btn-primary" onClick={() => fillDemo('customer')}>
              Demo Customer
            </button>
            <button type="button" className="neu-btn neu-btn-sm neu-btn-yellow" onClick={() => fillDemo('owner')}>
              <ShieldCheck size={14} /> Demo Factory Owner
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
