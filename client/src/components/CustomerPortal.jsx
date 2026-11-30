import { useEffect, useState } from 'react';
import {
  Award,
  Gift,
  History,
  KeyRound,
  PackageCheck,
  Sparkles,
  Ticket,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../api.js';

export function CustomerPortal({ user, onUserUpdate, notify }) {
  const [tab, setTab] = useState('rewards');
  const [codeInput, setCodeInput] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [lastClaim, setLastClaim] = useState(null);
  const [rewards, setRewards] = useState([]);
  const [claims, setClaims] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [redeemingId, setRedeemingId] = useState(null);

  async function loadCustomerData() {
    try {
      const [rewardsRes, claimsRes, redemptionsRes] = await Promise.all([
        apiRequest('/customer/rewards'),
        apiRequest('/customer/claims'),
        apiRequest('/customer/redemptions'),
      ]);
      setRewards(rewardsRes.rewards);
      setClaims(claimsRes.claims);
      setRedemptions(redemptionsRes.redemptions);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadCustomerData();
  }, []);

  async function handleClaimCode(e) {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setClaiming(true);
    setLastClaim(null);
    try {
      const data = await apiRequest('/customer/claim-code', {
        method: 'POST',
        body: { code: codeInput },
      });
      setLastClaim(data);
      setCodeInput('');
      onUserUpdate({ ...user, points_balance: data.pointsBalance });
      notify(data.message);
      await loadCustomerData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setClaiming(false);
    }
  }

  async function handleRedeem(reward) {
    setRedeemingId(reward.id);
    try {
      const data = await apiRequest('/customer/redeem-reward', {
        method: 'POST',
        body: { rewardId: reward.id },
      });
      onUserUpdate({ ...user, points_balance: data.pointsBalance });
      notify(data.message);
      setTab('redemptions');
      await loadCustomerData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRedeemingId(null);
    }
  }

  const tierProgress = Math.min(100, Math.round(((user.points_balance % 500) / 500) * 100));
  const tierName =
    user.points_balance >= 900 ? 'Platinum Box Member' : user.points_balance >= 400 ? 'Gold Member' : 'Silver Member';

  return (
    <div style={{ display: 'grid', gap: '1.6rem' }}>
      {/* Top Hero Row: Points Wallet + Claim Box Code */}
      <div className="grid-2">
        <section className="neu-card animate-fade-up stagger-1" style={{ padding: '1.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
            <div>
              <span className="badge badge-accent">
                <Award size={13} /> {tierName}
              </span>
              <div
                className="tabular"
                style={{
                  fontSize: '2.75rem',
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  marginTop: '0.6rem',
                  lineHeight: 1.1,
                }}
              >
                {user.points_balance.toLocaleString()}
                <span style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-secondary)', marginLeft: '0.45rem' }}>
                  pts
                </span>
              </div>
              <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {claims.length} verified box{claims.length === 1 ? '' : 'es'} &middot; {redemptions.length} reward
                {redemptions.length === 1 ? '' : 's'} redeemed
              </p>
            </div>
            <div
              className="neu-pill"
              style={{
                width: 54,
                height: 54,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--yellow-soft)',
                color: 'var(--yellow-ink)',
              }}
            >
              <Sparkles size={24} />
            </div>
          </div>

          <div style={{ marginTop: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.45rem' }}>
              <span>Next milestone progress</span>
              <span className="tabular">{tierProgress}%</span>
            </div>
            <div className="neu-inset" style={{ height: 12, padding: 2, borderRadius: 999 }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(6, tierProgress)}%`,
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #2563eb, #facc15)',
                  transition: 'width 0.65s var(--ease-spring)',
                }}
              />
            </div>
          </div>
        </section>

        <section className="neu-card animate-fade-up stagger-2" style={{ padding: '1.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.55rem' }}>
            <KeyRound size={20} color="var(--accent)" />
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>Claim Your Box Code</h2>
          </div>
          <p style={{ margin: '0 0 1rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Enter the single-use code printed inside your product box to verify purchase and earn points.
          </p>

          <form onSubmit={handleClaimCode} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <input
              className="neu-input mono"
              style={{ flex: '1 1 210px', textTransform: 'uppercase', letterSpacing: '0.06em' }}
              placeholder="BP-XXXX-XXXX-XXXX"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              required
            />
            <button type="submit" className="neu-btn neu-btn-primary" disabled={claiming}>
              <PackageCheck size={17} />
              {claiming ? 'Verifying...' : 'Verify & Claim'}
            </button>
          </form>

          {lastClaim && (
            <div
              className="neu-inset animate-scale-in"
              style={{
                marginTop: '1rem',
                padding: '0.85rem 1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.7rem',
              }}
            >
              <CheckCircle2 size={20} color="var(--success)" />
              <div style={{ fontSize: '0.86rem' }}>
                <strong>+{lastClaim.pointsAwarded} pts</strong> from {lastClaim.productName}{' '}
                <span className="mono" style={{ color: 'var(--text-muted)' }}>
                  ({lastClaim.batchCode})
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div className="neu-tabs">
          <button
            type="button"
            className={`neu-tab ${tab === 'rewards' ? 'active' : ''}`}
            onClick={() => setTab('rewards')}
          >
            <Gift size={16} /> Rewards Catalog
          </button>
          <button
            type="button"
            className={`neu-tab ${tab === 'claims' ? 'active' : ''}`}
            onClick={() => setTab('claims')}
          >
            <History size={16} /> My Box Claims ({claims.length})
          </button>
          <button
            type="button"
            className={`neu-tab ${tab === 'redemptions' ? 'active' : ''}`}
            onClick={() => setTab('redemptions')}
          >
            <Ticket size={16} /> My Redemptions ({redemptions.length})
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'rewards' && (
        <div className="grid-auto animate-fade-up">
          {rewards.map((reward, idx) => {
            const canAfford = user.points_balance >= reward.points_cost;
            const inStock = reward.stock > 0;
            return (
              <article
                key={reward.id}
                className={`neu-card neu-card-hover animate-fade-up stagger-${(idx % 4) + 1}`}
                style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span className="badge badge-neutral">{reward.category}</span>
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.9rem' }}>
                      {reward.points_cost} pts
                    </span>
                  </div>
                  <h3 style={{ margin: '0 0 0.45rem', fontSize: '1.05rem', fontWeight: 700 }}>{reward.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{reward.description}</p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {inStock ? `${reward.stock} left` : 'Out of stock'}
                  </span>
                  <button
                    type="button"
                    className={`neu-btn neu-btn-sm ${canAfford && inStock ? 'neu-btn-primary' : ''}`}
                    disabled={!canAfford || !inStock || redeemingId === reward.id}
                    onClick={() => handleRedeem(reward)}
                  >
                    {redeemingId === reward.id
                      ? 'Redeeming...'
                      : !inStock
                      ? 'Sold Out'
                      : !canAfford
                      ? `Need ${reward.points_cost - user.points_balance} more`
                      : 'Redeem'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === 'claims' && (
        <section className="neu-card animate-fade-up" style={{ padding: '1.5rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Verified Box Purchases</h3>
          {claims.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No boxes claimed yet. Enter a code from your product box above!
            </p>
          ) : (
            <div className="table-wrap">
              <table className="neu-table">
                <thead>
                  <tr>
                    <th>Box Code</th>
                    <th>Product</th>
                    <th>Batch</th>
                    <th>Points</th>
                    <th>Claimed At</th>
                  </tr>
                </thead>
                <tbody>
                  {claims.map((c) => (
                    <tr key={c.code}>
                      <td className="mono" style={{ fontWeight: 600 }}>{c.code}</td>
                      <td>{c.product_name}</td>
                      <td className="mono" style={{ color: 'var(--text-secondary)' }}>{c.batch_code}</td>
                      <td><span className="badge badge-success">+{c.points_per_box} pts</span></td>
                      <td style={{ color: 'var(--text-muted)' }}>{new Date(c.claimed_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'redemptions' && (
        <section className="neu-card animate-fade-up" style={{ padding: '1.5rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Reward Redemptions</h3>
          {redemptions.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              You haven&apos;t redeemed any rewards yet.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="neu-table">
                <thead>
                  <tr>
                    <th>Reward</th>
                    <th>Voucher Code</th>
                    <th>Points</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {redemptions.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 600 }}>{r.reward_title}</td>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>{r.fulfillment_code}</td>
                      <td className="tabular">{r.points_spent} pts</td>
                      <td>
                        <span
                          className={`badge ${
                            r.status === 'fulfilled'
                              ? 'badge-success'
                              : r.status === 'cancelled'
                              ? 'badge-danger'
                              : r.status === 'approved'
                              ? 'badge-accent'
                              : 'badge-warning'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>{new Date(r.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
