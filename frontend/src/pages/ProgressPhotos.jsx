import { useState, useEffect } from 'react';
import axios from 'axios';
import '../index.css';

function ProgressPhotos() {
  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [month, setMonth] = useState('');
  const [weight, setWeight] = useState('');
  const [notes, setNotes] = useState('');
  // In a real app, these would be file uploads to S3, but we'll use base64 or URL strings for MVP
  const [frontPhoto, setFrontPhoto] = useState('');
  const [sidePhoto, setSidePhoto] = useState('');
  const [backPhoto, setBackPhoto] = useState('');

  const [message, setMessage] = useState('');
  const [sendingId, setSendingId] = useState('');

  useEffect(() => {
    // Set default month to current YYYY-MM
    const date = new Date();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    setMonth(`${yyyy}-${mm}`);
    
    if (user?.id) fetchPhotos(user.id);
  }, []);

  const fetchPhotos = async (userId) => {
    try {
      const res = await axios.get(`/progress/user/${userId}`);
      setPhotos(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      await axios.post('/progress', {
        month,
        weight: Number(weight),
        notes,
        frontPhoto,
        sidePhoto,
        backPhoto
      });
      setMessage('Progress saved successfully!');
      fetchPhotos(user.id);
      
      setFrontPhoto('');
      setSidePhoto('');
      setBackPhoto('');
      setWeight('');
      setNotes('');
    } catch (err) {
      setMessage('Failed to save progress.');
    }
  };

  const handleSendToTrainer = async (photoId) => {
    setMessage('');
    setSendingId(photoId);
    try {
      const res = await axios.post(`/progress/${photoId}/send-to-trainer`);
      setMessage(res.data.message || 'Progress photos sent to your trainer.');
      fetchPhotos(user.id);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to send progress photos to trainer.');
    } finally {
      setSendingId('');
    }
  };

  const getReviewLabel = (status) => {
    if (status === 'pending') return 'Pending trainer review';
    if (status === 'verified') return 'Verified by trainer';
    if (status === 'rejected') return 'Needs changes';
    return 'Not sent';
  };

  const getReviewColor = (status) => {
    if (status === 'pending') return '#f59e0b';
    if (status === 'verified') return '#10b981';
    if (status === 'rejected') return '#ef4444';
    return '#94a3b8';
  };

  const handleFileChange = (e, setter) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setter(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  if (loading) return <div className="home-container"><p>Loading Progress Photos...</p></div>;

  return (
    <div className="dashboard-container" style={{ maxWidth: '1000px', margin: '0 auto', padding: '2rem' }}>
      <header className="dashboard-header">
        <h2>Progress Photos</h2>
        <p>Track your physical transformation month by month.</p>
      </header>

      {user?.role === 'user' && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h3>Add / Update Entry</h3>
          {message && <p className="alert-msg">{message}</p>}
          <form onSubmit={handleUpload} style={{ display: 'grid', gap: '1rem', marginTop: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required 
                style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px' }}/>
              <input type="number" placeholder="Weight (kg)" value={weight} onChange={(e) => setWeight(e.target.value)}
                style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px' }}/>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#94a3b8' }}>Front Photo</label>
                <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, setFrontPhoto)} style={{ color: 'white' }} />
                {frontPhoto && <img src={frontPhoto} alt="front" style={{ width: '100%', height: '150px', objectFit: 'cover', marginTop: '0.5rem', borderRadius: '8px' }} />}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#94a3b8' }}>Side Photo</label>
                <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, setSidePhoto)} style={{ color: 'white' }} />
                {sidePhoto && <img src={sidePhoto} alt="side" style={{ width: '100%', height: '150px', objectFit: 'cover', marginTop: '0.5rem', borderRadius: '8px' }} />}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#94a3b8' }}>Back Photo</label>
                <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, setBackPhoto)} style={{ color: 'white' }} />
                {backPhoto && <img src={backPhoto} alt="back" style={{ width: '100%', height: '150px', objectFit: 'cover', marginTop: '0.5rem', borderRadius: '8px' }} />}
              </div>
            </div>

            <textarea placeholder="Notes (e.g. feeling great, diet on track...)" value={notes} onChange={(e) => setNotes(e.target.value)}
              style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px', minHeight: '80px' }}></textarea>
            
            <button type="submit" className="cta-btn w-full">Save Progress Entry</button>
          </form>
        </div>
      )}

      <div>
        <h3>History</h3>
        {photos.length === 0 ? <p className="text-muted">No progress photos found.</p> : (
          <div style={{ display: 'grid', gap: '1.5rem', marginTop: '1rem' }}>
            {photos.map(p => (
              <div key={p._id} className="card" style={{ border: '1px solid var(--glass-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', marginBottom: '1rem', flexWrap: 'wrap' }}>
                  <div>
                    <h4 style={{ color: 'var(--primary-color)', marginBottom: '0.4rem' }}>
                      {p.month} <span style={{ color: '#94a3b8', fontSize: '0.9rem', marginLeft: '1rem' }}>Weight: {p.weight} kg</span>
                    </h4>
                    <p style={{ margin: 0, color: getReviewColor(p.reviewStatus), fontSize: '0.9rem', fontWeight: 600 }}>
                      {getReviewLabel(p.reviewStatus)}
                    </p>
                  </div>

                  {user?.role === 'user' && (
                    <button
                      type="button"
                      className="cta-btn small-btn"
                      onClick={() => handleSendToTrainer(p._id)}
                      disabled={sendingId === p._id || p.reviewStatus === 'pending'}
                      style={{ opacity: p.reviewStatus === 'pending' ? 0.65 : 1 }}
                    >
                      {sendingId === p._id ? 'Sending...' : p.reviewStatus === 'verified' ? 'Send Again' : 'Send to Trainer'}
                    </button>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                   {p.frontPhoto ? <img src={p.frontPhoto} alt="Front" style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '8px' }} /> : <div style={{ height: '200px', background: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', color: '#94a3b8' }}>No Front Photo</div>}
                   {p.sidePhoto ? <img src={p.sidePhoto} alt="Side" style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '8px' }} /> : <div style={{ height: '200px', background: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', color: '#94a3b8' }}>No Side Photo</div>}
                   {p.backPhoto ? <img src={p.backPhoto} alt="Back" style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '8px' }} /> : <div style={{ height: '200px', background: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', color: '#94a3b8' }}>No Back Photo</div>}
                </div>
                {p.notes && <p style={{ color: '#cbd5e1' }}><strong>Notes:</strong> {p.notes}</p>}
                {p.trainerFeedback && <p style={{ color: '#cbd5e1' }}><strong>Trainer feedback:</strong> {p.trainerFeedback}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default ProgressPhotos;
