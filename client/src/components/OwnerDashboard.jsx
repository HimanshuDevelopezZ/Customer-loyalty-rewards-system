import { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Boxes,
  CheckCircle2,
  Copy,
  Gift,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../api.js';

export function OwnerDashboard({ notify }) {
  const [tab, setTab] = useState('batches');
  const [summary, setSummary] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [batches, setBatches] = useState([]);
  const [codes, setCodes] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [redemptions, setRedemptions] = useState([]);

  // Batch generator state
  const [productName, setProductName] = useState('');
  const [sku, setSku] = useState('');
  const [pointsPerBox, setPointsPerBox] = useState(100);
  const [quantity, setQuantity] = useState(10);
  const [generatedCodes, setGeneratedCodes] = useState([]);
  const [creatingBatch, setCreatingBatch] = useState(false);

  // Code filter state
  const [codeQuery, setCodeQuery] = useState('');
  const [codeStatus, setCodeStatus] = useState('');

  // New reward state
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [rewardCost, setRewardCost] = useState(250);
  const [rewardStock, setRewardStock] = useState(50);
  const [rewardCategory, setRewardCategory] = useState('Merchandise');

  async function loadAll() {
    try {
      const [analyticsRes, batchesRes, codesRes, rewardsRes, redemptionsRes] = await Promise.all([
        apiRequest('/owner/analytics'),
        apiRequest('/owner/batches'),
        apiRequest('/owner/codes'),
        apiRequest('/owner/rewards'),
        apiRequest('/owner/redemptions'),
      ]);
      setSummary(analyticsRes.summary);
      setAuditLogs(analyticsRes.recentAuditLogs);
      setBatches(batchesRes.batches);
      setCodes(codesRes.codes);
      setRewards(rewardsRes.rewards);
      setRedemptions(redemptionsRes.redemptions);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function loadFilteredCodes(nextStatus = codeStatus, nextQuery = codeQuery) {
    const params = new URLSearchParams();
    if (nextStatus) params.set('status', nextStatus);
    if (nextQuery.trim()) params.set('q', nextQuery.trim());
    try {
      const data = await apiRequest(`/owner/codes?${params.toString()}`);
      setCodes(data.codes);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleCreateBatch(e) {
    e.preventDefault();
    setCreatingBatch(true);
    try {
      const data = await apiRequest('/owner/batches', {
        method: 'POST',
        body: {
          productName,
          sku,
          pointsPerBox: Number(pointsPerBox),
          quantity: Number(quantity),
        },
      });
      setGeneratedCodes(data.codes);
      setProductName('');
      setSku('');
      notify(`Created ${data.batch.batch_code} with ${data.codes.length} box codes.`);
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setCreatingBatch(false);
    }
  }

  async function handleToggleBatch(batchId) {
    try {
      await apiRequest(`/owner/batches/${batchId}/toggle`, { method: 'PATCH' });
      notify('Batch status updated.');
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleRevokeCode(codeId) {
    try {
      const data = await apiRequest(`/owner/codes/${codeId}/revoke`, { method: 'PATCH' });
      notify(data.message);
      await loadAll();
      await loadFilteredCodes();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleCreateReward(e) {
    e.preventDefault();
    try {
      await apiRequest('/owner/rewards', {
        method: 'POST',
        body: {
          title: rewardTitle,
          description: rewardDesc,
          pointsCost: Number(rewardCost),
          stock: Number(rewardStock),
          category: rewardCategory,
        },
      });
      setRewardTitle('');
      setRewardDesc('');
      notify('New reward added to catalog.');
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleToggleReward(rewardId) {
    try {
      await apiRequest(`/owner/rewards/${rewardId}/toggle`, { method: 'PATCH' });
      notify('Reward availability updated.');
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleRedemptionStatus(id, status) {
    try {
      await apiRequest(`/owner/redemptions/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      notify(`Redemption marked as ${status}.`);
      await loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function copyGeneratedCodes() {
    navigator.clipboard.writeText(generatedCodes.join('\n'));
    notify('Copied all generated box codes to clipboard.');
  }

  return (
    <div style={{ display: 'grid', gap: '1.6rem' }}>
      {/* KPI Summary Grid */}
      {summary && (
        <div className="grid-auto">
          <div className="neu-card animate-fade-up stagger-1" style={{ padding: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>
              <span>Box Codes</span>
              <Boxes size={18} color="var(--accent)" />
            </div>
            <div className="tabular" style={{ fontSize: '1.9rem', fontWeight: 800, margin: '0.35rem 0' }}>
              {summary.totalCodes}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {summary.unclaimedCodes} unclaimed &middot; {summary.redeemedCodes} claimed &middot; {summary.revokedCodes} revoked
            </div>
          </div>

          <div className="neu-card animate-fade-up stagger-2" style={{ padding: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>
              <span>Points Issued</span>
              <Sparkles size={18} color="var(--success)" />
            </div>
            <div className="tabular" style={{ fontSize: '1.9rem', fontWeight: 800, margin: '0.35rem 0' }}>
              {summary.totalPointsIssued.toLocaleString()}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Across {summary.totalCustomers} registered customer{summary.totalCustomers === 1 ? '' : 's'}
            </div>
          </div>

          <div className="neu-card animate-fade-up stagger-3" style={{ padding: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>
              <span>Pending Fulfillment</span>
              <Truck size={18} color="var(--warning)" />
            </div>
            <div className="tabular" style={{ fontSize: '1.9rem', fontWeight: 800, margin: '0.35rem 0' }}>
              {summary.pendingRedemptions}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Awaiting factory dispatch
            </div>
          </div>

          <div className="neu-card animate-fade-up stagger-4" style={{ padding: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>
              <span>Blocked Claims (24h)</span>
              <ShieldAlert size={18} color={summary.failedClaimAttempts24h > 0 ? 'var(--danger)' : 'var(--success)'} />
            </div>
            <div className="tabular" style={{ fontSize: '1.9rem', fontWeight: 800, margin: '0.35rem 0' }}>
              {summary.failedClaimAttempts24h}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Invalid, duplicate, or revoked attempts
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div>
        <div className="neu-tabs" style={{ flexWrap: 'wrap' }}>
          <button type="button" className={`neu-tab ${tab === 'batches' ? 'active' : ''}`} onClick={() => setTab('batches')}>
            <Boxes size={16} /> Batches &amp; Generator
          </button>
          <button type="button" className={`neu-tab ${tab === 'codes' ? 'active' : ''}`} onClick={() => setTab('codes')}>
            <Ban size={16} /> Box Codes
          </button>
          <button type="button" className={`neu-tab ${tab === 'rewards' ? 'active' : ''}`} onClick={() => setTab('rewards')}>
            <Gift size={16} /> Rewards &amp; Fulfillment
          </button>
          <button type="button" className={`neu-tab ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
            <Activity size={16} /> Security Audit
          </button>
        </div>
      </div>

      {/* Tab 1: Batches & Code Generator */}
      {tab === 'batches' && (
        <div style={{ display: 'grid', gap: '1.5rem' }} className="animate-fade-up">
          <section className="neu-card" style={{ padding: '1.65rem' }}>
            <h3 style={{ margin: '0 0 1rem', fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Plus size={18} color="var(--accent)" /> Generate New Factory Box Batch
            </h3>
            <form onSubmit={handleCreateBatch} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.9rem', alignItems: 'end' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Product Name</label>
                <input className="neu-input" placeholder="Espresso Roast 1kg" value={productName} onChange={(e) => setProductName(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>SKU</label>
                <input className="neu-input mono" placeholder="ESP-1000" value={sku} onChange={(e) => setSku(e.target.value.toUpperCase())} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Points / Box</label>
                <input className="neu-input tabular" type="number" min="1" value={pointsPerBox} onChange={(e) => setPointsPerBox(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Box Quantity</label>
                <input className="neu-input tabular" type="number" min="1" max="500" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
              </div>
              <button type="submit" className="neu-btn neu-btn-primary" disabled={creatingBatch}>
                {creatingBatch ? 'Generating...' : 'Generate Codes'}
              </button>
            </form>

            {generatedCodes.length > 0 && (
              <div className="neu-inset animate-scale-in" style={{ marginTop: '1.25rem', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CheckCircle2 size={16} color="var(--success)" /> Printable Box Codes ({generatedCodes.length})
                  </span>
                  <button type="button" className="neu-btn neu-btn-sm neu-btn-yellow" onClick={copyGeneratedCodes}>
                    <Copy size={14} /> Copy All
                  </button>
                </div>
                <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', maxHeight: 140, overflowY: 'auto', fontSize: '0.82rem' }}>
                  {generatedCodes.map((c) => (
                    <span key={c} className="badge badge-accent mono">{c}</span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="neu-card" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Factory Production Batches</h3>
            <div className="table-wrap">
              <table className="neu-table">
                <thead>
                  <tr>
                    <th>Batch Code</th>
                    <th>Product</th>
                    <th>Points</th>
                    <th>Unclaimed / Claimed / Revoked</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id}>
                      <td className="mono" style={{ fontWeight: 600 }}>{b.batch_code}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.product_name}</div>
                        <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{b.sku}</div>
                      </td>
                      <td className="tabular">{b.points_per_box} pts</td>
                      <td className="tabular">
                        {b.unclaimed_count} / {b.redeemed_count} / {b.revoked_count}
                      </td>
                      <td>
                        <span className={`badge ${b.is_active ? 'badge-success' : 'badge-danger'}`}>
                          {b.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="neu-btn neu-btn-sm" onClick={() => handleToggleBatch(b.id)}>
                          {b.is_active ? 'Disable Batch' : 'Activate Batch'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Box Codes */}
      {tab === 'codes' && (
        <section className="neu-card animate-fade-up" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '1.1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Issued Box Codes</h3>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <input
                className="neu-input mono"
                style={{ width: 210, padding: '0.55rem 0.9rem' }}
                placeholder="Search BP-..."
                value={codeQuery}
                onChange={(e) => setCodeQuery(e.target.value)}
              />
              <select
                className="neu-select"
                style={{ width: 145, padding: '0.55rem 0.9rem' }}
                value={codeStatus}
                onChange={(e) => {
                  setCodeStatus(e.target.value);
                  loadFilteredCodes(e.target.value, codeQuery);
                }}
              >
                <option value="">All Statuses</option>
                <option value="unclaimed">Unclaimed</option>
                <option value="redeemed">Redeemed</option>
                <option value="revoked">Revoked</option>
              </select>
              <button type="button" className="neu-btn neu-btn-sm" onClick={() => loadFilteredCodes()}>
                <Search size={14} /> Filter
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="neu-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Batch / Product</th>
                  <th>Status</th>
                  <th>Claimed By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => (
                  <tr key={c.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{c.code}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.product_name}</div>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{c.batch_code}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          c.status === 'redeemed' ? 'badge-success' : c.status === 'revoked' ? 'badge-danger' : 'badge-accent'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{c.claimed_by_email || '—'}</td>
                    <td>
                      {c.status === 'unclaimed' ? (
                        <button type="button" className="neu-btn neu-btn-sm neu-btn-danger" onClick={() => handleRevokeCode(c.id)}>
                          Revoke
                        </button>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Locked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Rewards & Fulfillment */}
      {tab === 'rewards' && (
        <div style={{ display: 'grid', gap: '1.5rem' }} className="animate-fade-up">
          <section className="neu-card" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Customer Reward Fulfillment Queue</h3>
            {redemptions.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No customer reward redemptions yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="neu-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Reward</th>
                      <th>Voucher</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {redemptions.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{r.customer_name}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.customer_email}</div>
                        </td>
                        <td>{r.reward_title}</td>
                        <td className="mono" style={{ fontWeight: 700 }}>{r.fulfillment_code}</td>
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
                        <td>
                          {r.status !== 'cancelled' && r.status !== 'fulfilled' ? (
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              {r.status === 'pending' && (
                                <button type="button" className="neu-btn neu-btn-sm" onClick={() => handleRedemptionStatus(r.id, 'approved')}>
                                  Approve
                                </button>
                              )}
                              <button type="button" className="neu-btn neu-btn-sm neu-btn-primary" onClick={() => handleRedemptionStatus(r.id, 'fulfilled')}>
                                Fulfill
                              </button>
                              <button type="button" className="neu-btn neu-btn-sm neu-btn-danger" onClick={() => handleRedemptionStatus(r.id, 'cancelled')}>
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Completed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="neu-card" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Add &amp; Manage Catalog Rewards</h3>
            <form onSubmit={handleCreateReward} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.85rem', alignItems: 'end', marginBottom: '1.25rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Title</label>
                <input className="neu-input" placeholder="Canvas Tote Bag" value={rewardTitle} onChange={(e) => setRewardTitle(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Description</label>
                <input className="neu-input" placeholder="Heavyweight cotton tote" value={rewardDesc} onChange={(e) => setRewardDesc(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Points Cost</label>
                <input className="neu-input tabular" type="number" min="1" value={rewardCost} onChange={(e) => setRewardCost(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Stock</label>
                <input className="neu-input tabular" type="number" min="0" value={rewardStock} onChange={(e) => setRewardStock(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.35rem' }}>Category</label>
                <input className="neu-input" value={rewardCategory} onChange={(e) => setRewardCategory(e.target.value)} required />
              </div>
              <button type="submit" className="neu-btn neu-btn-primary">Add Reward</button>
            </form>

            <div className="table-wrap">
              <table className="neu-table">
                <thead>
                  <tr>
                    <th>Reward</th>
                    <th>Category</th>
                    <th>Cost</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rewards.map((rw) => (
                    <tr key={rw.id}>
                      <td style={{ fontWeight: 600 }}>{rw.title}</td>
                      <td>{rw.category}</td>
                      <td className="tabular">{rw.points_cost} pts</td>
                      <td className="tabular">{rw.stock}</td>
                      <td>
                        <span className={`badge ${rw.is_active ? 'badge-success' : 'badge-neutral'}`}>
                          {rw.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="neu-btn neu-btn-sm" onClick={() => handleToggleReward(rw.id)}>
                          {rw.is_active ? 'Hide' : 'Show'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 4: Security Audit Log */}
      {tab === 'audit' && (
        <section className="neu-card animate-fade-up" style={{ padding: '1.5rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Security &amp; Anti-Fraud Audit Log</h3>
          <div className="table-wrap">
            <table className="neu-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Outcome</th>
                  <th>Code</th>
                  <th>Actor</th>
                  <th>Details</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{log.action}</td>
                    <td>
                      <span className={`badge ${log.success ? 'badge-success' : 'badge-danger'}`}>
                        {log.success ? 'Allowed' : 'Blocked'}
                      </span>
                    </td>
                    <td className="mono">{log.code_attempted || '—'}</td>
                    <td>{log.user_email || log.ip_address || '—'}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{log.details}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
