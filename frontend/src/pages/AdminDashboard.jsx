    import { useState, useEffect } from 'react';
import axios from 'axios';
import '../index.css';

function AdminDashboard() {
  const [stats, setStats] = useState({ totalUsers: 0, totalTrainers: 0, totalProfit: 0, users: [], trainers: [] });
  const [pendingTrainers, setPendingTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  const fetchStats = async () => {
    try {
      const res = await axios.get('/users/admin/stats');
      setStats(res.data);
    } catch (err) {
      console.error('Failed to fetch admin stats', err);
      setError('Failed to fetch dashboard statistics.');
    }
  };

  const fetchPendingTrainers = async () => {
    try {
      const res = await axios.get('/users/admin/pending-trainers');
      setPendingTrainers(res.data);
    } catch (err) {
      console.error('Failed to fetch pending trainers', err);
    }
  };

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchPendingTrainers()]);
      setLoading(false);
    };

    loadData();
  }, []);

  const handleApproveTrainer = async (trainerId) => {
    try {
      const res = await axios.put(`/users/admin/approve-trainer/${trainerId}`);
      setMessage(res.data.message);
      setPendingTrainers(pendingTrainers.filter(t => t._id !== trainerId));
      fetchStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to approve trainer.');
    }
  };

  const handleRejectTrainer = async (trainerId) => {
    try {
      const res = await axios.put(`/users/admin/reject-trainer/${trainerId}`);
      setMessage(res.data.message);
      setPendingTrainers(pendingTrainers.filter(t => t._id !== trainerId));
      fetchStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reject trainer.');
    }
  };

  const handleToggleBan = async (userId, isBanned) => {
    try {
      const endpoint = isBanned ? 'unban' : 'ban';
      const res = await axios.put(`/users/admin/${endpoint}/${userId}`);
      setMessage(res.data.message);
      fetchStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update ban status.');
    }
  };

  if (loading) {
    return <div className="home-container"><p>Loading Dashboard...</p></div>;
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="home-container">
        <div className="card">
          <h2 style={{ color: '#ef4444' }}>Access Denied</h2>
          <p>You must be an admin to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h2>Admin Portal</h2>
        <p>Manage platform registrations, users, safety controls, and platform revenue.</p>
      </header>

      {message && <p className="alert-msg" style={{ background: 'rgba(16, 185, 129, 0.1)', borderLeft: '4px solid #10b981', color: '#d1fae5', padding: '0.75rem', marginBottom: '1.5rem' }}>{message}</p>}
      {error && <p className="alert-msg" style={{ background: 'rgba(239, 68, 68, 0.1)', borderLeft: '4px solid #ef4444', color: '#fee2e2', padding: '0.75rem', marginBottom: '1.5rem' }}>{error}</p>}

      <div className="summary-stats admin-stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat">
          <label>Total Registered Users</label>
          <span>{stats.totalUsers || 0}</span>
        </div>
        <div className="stat">
          <label>Total Registered Trainers</label>
          <span>{stats.totalTrainers || 0}</span>
        </div>
        <div className="stat" style={{ borderBottom: '2px solid var(--green)' }}>
          <label>Profit Generated So Far</label>
          <span style={{ color: 'var(--green)' }}>₹{(stats.totalProfit || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
        </div>
      </div>

      {/* Pending Trainer Approvals Section */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <h3>⭐ Pending Trainer Approvals ({pendingTrainers.length})</h3>
        {pendingTrainers.length === 0 ? (
          <p className="text-muted">No pending applications at the moment.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            {pendingTrainers.map(trainer => (
              <div key={trainer._id} style={{ display: 'flex', flexDirection: 'column', padding: '1rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem' }}>{trainer.name}</strong>
                    <p style={{ margin: '0.2rem 0', color: '#94a3b8', fontSize: '0.9rem' }}>{trainer.email}</p>
                    <p style={{ margin: '0.2rem 0', color: '#cbd5e1', fontSize: '0.9rem' }}>
                      <strong>Specialty:</strong> {trainer.profile?.specialty || 'N/A'} | <strong>Pricing:</strong> ₹{trainer.profile?.price || 0}/session
                    </p>
                    {trainer.profile?.bio && (
                      <p style={{ margin: '0.5rem 0 0 0', color: '#94a3b8', fontSize: '0.85rem', fontStyle: 'italic' }}>
                        "{trainer.profile.bio}"
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="cta-btn small-btn" style={{ background: '#10b981' }} onClick={() => handleApproveTrainer(trainer._id)}>
                      Approve
                    </button>
                    <button className="cta-btn small-btn" style={{ background: '#ef4444' }} onClick={() => handleRejectTrainer(trainer._id)}>
                      Reject
                    </button>
                  </div>
                </div>
                {trainer.certifications && trainer.certifications.length > 0 && (
                  <div style={{ marginTop: '0.75rem', borderTop: '1px solid var(--glass-border)', paddingTop: '0.5rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#3b82f6' }}>Certifications & Qualifications:</span>
                    <ul style={{ paddingLeft: '1.25rem', marginTop: '0.25rem', fontSize: '0.85rem', color: '#cbd5e1' }}>
                      {trainer.certifications.map((cert, index) => (
                        <li key={index}>{cert}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="dashboard-grid">
        {/* User Management List */}
        <div className="card">
          <h3>Users List ({stats.users?.length || 0})</h3>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {stats.users?.map(u => (
              <li key={u._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderBottom: '1px solid var(--glass-border)' }}>
                <div>
                  <strong style={{ color: u.isBanned ? '#94a3b8' : 'white', textDecoration: u.isBanned ? 'line-through' : 'none' }}>
                    {u.name}
                  </strong>
                  <span style={{ color: '#64748b', fontSize: '0.85rem', marginLeft: '0.5rem' }}>({u.email})</span>
                  {u.isBanned && <span style={{ color: '#ef4444', fontSize: '0.75rem', marginLeft: '0.5rem', fontWeight: 'bold' }}>[BANNED]</span>}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => handleToggleBan(u._id, u.isBanned)}
                    className="cta-btn small-btn"
                    style={{ background: u.isBanned ? '#10b981' : '#ef4444', padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                  >
                    {u.isBanned ? 'Unban' : 'Ban'}
                  </button>
                </div>
              </li>
            ))}
            {(!stats.users || stats.users.length === 0) && <p className="text-muted">No users found.</p>}
          </ul>
        </div>

        {/* Trainer Management List */}
        <div className="card">
          <h3>Trainers List ({stats.trainers?.length || 0})</h3>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {stats.trainers?.map(t => (
              <li key={t._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderBottom: '1px solid var(--glass-border)' }}>
                <div>
                  <strong style={{ color: t.isBanned ? '#94a3b8' : 'white', textDecoration: t.isBanned ? 'line-through' : 'none' }}>
                    {t.name}
                  </strong>
                  <span style={{ color: '#64748b', fontSize: '0.85rem', marginLeft: '0.5rem' }}>({t.email})</span>
                  <span style={{ 
                    fontSize: '0.75rem', 
                    marginLeft: '0.5rem', 
                    padding: '0.1rem 0.3rem', 
                    borderRadius: '4px',
                    fontWeight: 'bold',
                    background: t.verificationStatus === 'approved' ? 'rgba(16,185,129,0.2)' : t.verificationStatus === 'rejected' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)',
                    color: t.verificationStatus === 'approved' ? '#10b981' : t.verificationStatus === 'rejected' ? '#ef4444' : '#f59e0b'
                  }}>
                    {t.verificationStatus.toUpperCase()}
                  </span>
                  {t.isBanned && <span style={{ color: '#ef4444', fontSize: '0.75rem', marginLeft: '0.5rem', fontWeight: 'bold' }}>[BANNED]</span>}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => handleToggleBan(t._id, t.isBanned)}
                    className="cta-btn small-btn"
                    style={{ background: t.isBanned ? '#10b981' : '#ef4444', padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                  >
                    {t.isBanned ? 'Unban' : 'Ban'}
                  </button>
                </div>
              </li>
            ))}
            {(!stats.trainers || stats.trainers.length === 0) && <p className="text-muted">No trainers found.</p>}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
