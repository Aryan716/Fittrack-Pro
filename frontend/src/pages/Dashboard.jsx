import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import '../index.css';

function Dashboard() {
  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState(user);

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      navigate('/admin');
    }
  }, [currentUser, navigate]);
  
  // Daily log state for client
  const [foodItems, setFoodItems] = useState([]);
  const [foodQuery, setFoodQuery] = useState('');
  const [quantity, setQuantity] = useState(1);
  
  const [weight, setWeight] = useState(0);
  const [water, setWater] = useState(0);
  const [sleep, setSleep] = useState(0);
  const [steps, setSteps] = useState(0);
  const [workoutCompleted, setWorkoutCompleted] = useState(false);
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [trainerSubscriptions, setTrainerSubscriptions] = useState([]);
  
  // Charts & History Data
  const [historyData, setHistoryData] = useState([]);
  const [chartType, setChartType] = useState('calories'); // 'calories' | 'protein' | 'weight'
  
  // Trainer specific state
  const [priorityRequests, setPriorityRequests] = useState([]);
  const [clientRequests, setClientRequests] = useState([]);
  const [clients, setClients] = useState([]);
  const [progressReviews, setProgressReviews] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null); // Client detail view
  const [clientHistory, setClientHistory] = useState([]);
  const [clientLogDate, setClientLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [clientSelectedLog, setClientSelectedLog] = useState(null);
  const [trainerCertifications, setTrainerCertifications] = useState('');
  const [trainerSpecialty, setTrainerSpecialty] = useState(currentUser?.profile?.specialty || 'General Fitness');
  const [trainerPrice, setTrainerPrice] = useState(currentUser?.profile?.price || 50);
  const [trainerBio, setTrainerBio] = useState(currentUser?.profile?.bio || '');
  
  // Dynamic daily targets based on user details
  const getTargets = (u) => {
    const userWeight = u?.profile?.weight || 70; // kg default
    const goal = u?.profile?.goal || 'maintain';
    
    let baseCalories = userWeight * 30; // standard multiplier
    if (goal === 'lose') baseCalories -= 500;
    if (goal === 'gain') baseCalories += 350;
    
    return {
      calories: Math.max(1200, Math.round(baseCalories)),
      protein: Math.round(userWeight * 2.0), // 2g per kg
      carbs: Math.round((baseCalories * 0.45) / 4), // 45% of calories
      fats: Math.round((baseCalories * 0.25) / 9)   // 25% of calories
    };
  };

  const targets = getTargets(currentUser);
  const [totals, setTotals] = useState({ calories: 0, protein: 0, carbs: 0, fats: 0 });

  // Load today's log and history for client
  useEffect(() => {
    if (currentUser?.role === 'user') {
      fetchDailyLog();
      fetchHistory();
    }
  }, [currentUser?.role, logDate]);

  // Load trainer dashboards
  useEffect(() => {
    if (currentUser?.role === 'trainer' && currentUser?.verificationStatus === 'approved') {
      fetchTrainerData();
      fetchTrainerPhotoReviews();
    }
  }, [currentUser?.id, currentUser?.role, currentUser?.verificationStatus]);

  useEffect(() => {
    if (!currentUser) return;
    fetchAnalytics();
    if (currentUser.role === 'user') fetchSubscription();
    if (currentUser.role === 'trainer') fetchTrainerSubscriptions();
  }, [currentUser?.id, currentUser?.role]);

  const fetchTrainerData = async () => {
    try {
      const res = await axios.get(`/users/trainer-data/${currentUser.id}`);
      setPriorityRequests(res.data.priorityRequests || []);
      setClientRequests(res.data.clientRequests || []);
      setClients(res.data.clients || []);
    } catch (err) {
      console.error('Failed to fetch trainer data', err);
    }
  };

  const fetchTrainerPhotoReviews = async () => {
    try {
      const res = await axios.get('/progress/trainer/reviews');
      setProgressReviews(res.data || []);
    } catch (err) {
      console.error('Failed to fetch trainer photo reviews', err);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await axios.get('/analytics/dashboard');
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to fetch analytics dashboard', err);
    }
  };

  const fetchSubscription = async () => {
    if (currentUser?.role !== 'user') return;
    try {
      const res = await axios.get('/subscription/client');
      setSubscription(res.data);
    } catch (err) {
      setSubscription(null);
    }
  };

  const fetchTrainerSubscriptions = async () => {
    if (currentUser?.role !== 'trainer') return;
    try {
      const res = await axios.get('/subscription/trainer/clients');
      setTrainerSubscriptions(res.data || []);
    } catch (err) {
      console.error('Failed to fetch trainer subscriptions', err);
    }
  };

  const handleCancelSubscription = async () => {
    if (!subscription) return;
    try {
      const res = await axios.put(`/subscription/cancel/${subscription._id}`);
      setSubscription(res.data);
      setSuccessMsg('Subscription cancelled successfully.');
    } catch (err) {
      setErrorMsg('Could not cancel the subscription.');
    }
  };

  const fetchDailyLog = async () => {
    try {
      setIsLoading(true);
      const res = await axios.get(`/logs/today?date=${logDate}`);
      
      setFoodItems(res.data.foods || []);
      setWeight(res.data.weight || currentUser?.profile?.weight || 0);
      setWater(res.data.water || 0);
      setSleep(res.data.sleep || 0);
      setSteps(res.data.steps || 0);
      setWorkoutCompleted(res.data.workoutCompleted || false);
    } catch (err) {
      console.error('Error fetching daily log:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`/logs/history/${currentUser.id}?days=7`);
      // Map logs to simple format for chart
      const chartRows = res.data.map(log => {
        const dateObj = new Date(log.date);
        return {
          date: `${dateObj.getMonth() + 1}/${dateObj.getDate()}`,
          calories: log.totals?.calories || 0,
          targetCalories: targets.calories,
          protein: log.totals?.protein || 0,
          targetProtein: targets.protein,
          weight: log.weight || currentUser?.profile?.weight || 0,
          steps: log.steps || 0,
          sleep: log.sleep || 0,
          workout: log.workoutCompleted ? 1 : 0
        };
      });
      setHistoryData(chartRows);
    } catch (err) {
      console.error('Error fetching log history:', err);
    }
  };

  const handleSaveDailyLog = async () => {
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await axios.post('/logs', {
        date: logDate,
        foods: foodItems,
        weight,
        water,
        sleep,
        steps,
        workoutCompleted
      });
      setSuccessMsg('Daily log saved successfully.');
      fetchHistory(); // refresh trends chart
    } catch (err) {
      setErrorMsg('Failed to save daily log.');
    }
  };

  const handleAcceptClient = async (clientId) => {
    try {
      await axios.post('/users/accept-client', { clientId });
      setClientRequests(clientRequests.filter(c => c._id !== clientId));
      const newClient = clientRequests.find(c => c._id === clientId);
      if (newClient) setClients([...clients, newClient]);
    } catch (err) {
      console.error('Failed to accept client', err);
    }
  };

  const handleReviewProgressPhoto = async (photoId, reviewStatus) => {
    const defaultFeedback = reviewStatus === 'verified'
      ? 'Progress photo verified.'
      : 'Please upload clearer progress photos.';
    const trainerFeedback = window.prompt('Trainer feedback', defaultFeedback) || defaultFeedback;

    try {
      await axios.put(`/progress/${photoId}/review`, { reviewStatus, trainerFeedback });
      fetchTrainerPhotoReviews();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not update progress photo review.');
    }
  };

  const handleTrainerVerificationSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    const certifications = trainerCertifications
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);

    if (certifications.length === 0) {
      setErrorMsg('Please add at least one certification or qualification.');
      return;
    }

    try {
      const res = await axios.put('/users/trainer/certifications', {
        certifications,
        specialty: trainerSpecialty,
        price: Number(trainerPrice),
        bio: trainerBio
      });

      setCurrentUser(res.data.user);
      sessionStorage.setItem('user', JSON.stringify(res.data.user));
      setSuccessMsg(res.data.message || 'Verification details submitted.');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not submit verification details.');
    }
  };

  useEffect(() => {
    // Recalculate food totals
    const newTotals = foodItems.reduce((acc, curr) => ({
      calories: acc.calories + Number(curr.calories),
      protein: acc.protein + Number(curr.protein),
      carbs: acc.carbs + Number(curr.carbs),
      fats: acc.fats + Number(curr.fats)
    }), { calories: 0, protein: 0, carbs: 0, fats: 0 });
    setTotals(newTotals);
  }, [foodItems]);

  const handleAddFood = async (e) => {
    e.preventDefault();
    if (!foodQuery.trim()) return;
    
    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await axios.get(`/nutrition/search?food=${foodQuery}`);
      if (res.data) {
        const adjustedFood = {
          ...res.data,
          name: `${quantity}x ${res.data.name}`,
          calories: res.data.calories * quantity,
          protein: res.data.protein * quantity,
          carbs: res.data.carbs * quantity,
          fats: res.data.fats * quantity
        };
        setFoodItems([...foodItems, adjustedFood]);
        setFoodQuery('');
        setQuantity(1);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to fetch nutrition data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveFood = (idx) => {
    setFoodItems(foodItems.filter((_, index) => index !== idx));
  };

  // Trainer client progress review loading
  const handleViewClientProgress = async (client) => {
    setSelectedClient(client);
    setClientSelectedLog(null);
    try {
      // Load history
      const resHistory = await axios.get(`/logs/history/${client._id}?days=7`);
      const clientTargets = getTargets(client);
      
      const chartRows = resHistory.data.map(log => {
        const dateObj = new Date(log.date);
        return {
          date: `${dateObj.getMonth() + 1}/${dateObj.getDate()}`,
          calories: log.totals?.calories || 0,
          targetCalories: clientTargets.calories,
          protein: log.totals?.protein || 0,
          targetProtein: clientTargets.protein,
          weight: log.weight || client.profile?.weight || 0,
          steps: log.steps || 0
        };
      });
      setClientHistory(chartRows);

      // Load specific day's log (today)
      fetchClientDayLog(client._id, clientLogDate);
    } catch (err) {
      console.error('Error fetching client details:', err);
    }
  };

  const fetchClientDayLog = async (clientId, date) => {
    try {
      const res = await axios.get(`/logs/client/${clientId}?date=${date}`);
      setClientSelectedLog(res.data);
    } catch (err) {
      setClientSelectedLog(null);
    }
  };

  // Trigger load whenever review date changes
  useEffect(() => {
    if (selectedClient) {
      fetchClientDayLog(selectedClient._id, clientLogDate);
    }
  }, [clientLogDate, selectedClient]);

  if (!currentUser) {
    return <div className="home-container"><p>Please log in to view the dashboard.</p></div>;
  }

  // Trainer Dashboard render
  if (currentUser.role === 'trainer') {
    if (currentUser.verificationStatus !== 'approved') {
      const isRejected = currentUser.verificationStatus === 'rejected';

      return (
        <div className="dashboard-container">
          <header className="dashboard-header">
            <h2>Welcome, Trainer {currentUser.name}!</h2>
            <p>
              {isRejected
                ? 'Your trainer verification was rejected. Update your details and submit again.'
                : 'Your trainer account is pending admin approval.'}
            </p>
          </header>

          {successMsg && <p className="alert-msg" style={{ background: 'rgba(16,185,129,0.1)', borderLeft: '4px solid #10b981', color: '#10b981', marginBottom: '1.5rem' }}>{successMsg}</p>}
          {errorMsg && <p className="alert-msg" style={{ marginBottom: '1.5rem' }}>{errorMsg}</p>}

          <div className="dashboard-grid">
            <div className="card">
              <h3>Verification Status</h3>
              <div className="summary-stats" style={{ gridTemplateColumns: '1fr' }}>
                <div className={`stat ${isRejected ? 'danger' : 'warning'}`}>
                  <label>Status</label>
                  <span>{currentUser.verificationStatus || 'pending'}</span>
                </div>
              </div>
              <p className="text-muted" style={{ marginTop: '1.5rem' }}>
                Approved trainers can appear in the trainer list, accept clients, manage requests, and review client progress.
              </p>
            </div>

            <div className="card">
              <h3>Submit Trainer Details</h3>
              <form className="food-form" onSubmit={handleTrainerVerificationSubmit}>
                <input
                  type="text"
                  placeholder="Specialty"
                  value={trainerSpecialty}
                  onChange={(e) => setTrainerSpecialty(e.target.value)}
                  required
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Session price"
                  value={trainerPrice}
                  onChange={(e) => setTrainerPrice(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Certifications, comma separated"
                  value={trainerCertifications}
                  onChange={(e) => setTrainerCertifications(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Short trainer bio"
                  value={trainerBio}
                  onChange={(e) => setTrainerBio(e.target.value)}
                />
                <button type="submit" className="cta-btn small-btn w-full">
                  Submit for Review
                </button>
              </form>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="dashboard-container">
        {selectedClient ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <div>
                <h2>Client Profile: {selectedClient.name}</h2>
                <p style={{ color: '#cbd5e1' }}>Goal: {selectedClient.profile?.goal?.toUpperCase()} | Starting Weight: {selectedClient.profile?.weight}kg</p>
              </div>
              <button className="cta-btn small-btn" onClick={() => setSelectedClient(null)}>
                ← Back to Clients List
              </button>
            </div>

            <div className="dashboard-grid">
              {/* Daily Log Review Panel */}
              <div className="card">
                <h3>Daily Logs Review</h3>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  <input 
                    type="date" 
                    value={clientLogDate} 
                    onChange={(e) => setClientLogDate(e.target.value)} 
                    style={{ padding: '0.5rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px', flex: 1 }}
                  />
                </div>

                {clientSelectedLog ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div className="summary-stats">
                      <div className="stat">
                        <label>Calories</label>
                        <span>{clientSelectedLog.totals?.calories || 0} kcal</span>
                      </div>
                      <div className="stat">
                        <label>Protein</label>
                        <span>{clientSelectedLog.totals?.protein || 0}g</span>
                      </div>
                      <div className="stat">
                        <label>Weight</label>
                        <span>{clientSelectedLog.weight || 'N/A'} kg</span>
                      </div>
                      <div className="stat">
                        <label>Steps</label>
                        <span>{clientSelectedLog.steps || 0}</span>
                      </div>
                    </div>
                    
                    <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                      <strong>Other metrics:</strong>
                      <p style={{ margin: '0.25rem 0', color: '#cbd5e1' }}>Water: {clientSelectedLog.water || 0} ml</p>
                      <p style={{ margin: '0.25rem 0', color: '#cbd5e1' }}>Sleep: {clientSelectedLog.sleep || 0} hrs</p>
                      <p style={{ margin: '0.25rem 0', color: '#cbd5e1' }}>Workout Completed: {clientSelectedLog.workoutCompleted ? '✅ Yes' : '❌ No'}</p>
                    </div>

                    <div>
                      <h4 style={{ color: '#94a3b8', marginBottom: '0.5rem' }}>Food Items:</h4>
                      <ul style={{ listStyle: 'circle', paddingLeft: '1.25rem' }}>
                        {clientSelectedLog.foods?.map((f, i) => (
                          <li key={i}>{f.name} ({f.calories} kcal, P: {f.protein}g)</li>
                        ))}
                        {(!clientSelectedLog.foods || clientSelectedLog.foods.length === 0) && <li>No foods logged.</li>}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted">No log entry found for the client on {clientLogDate}.</p>
                )}
              </div>

              {/* Progress Analytics Charts Panel */}
              <div className="card">
                <h3>Client Progression Trends</h3>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                  <button className={`cta-btn small-btn ${chartType === 'calories' ? '' : 'secondary'}`} style={{ opacity: chartType === 'calories' ? 1 : 0.6 }} onClick={() => setChartType('calories')}>Calories</button>
                  <button className={`cta-btn small-btn ${chartType === 'protein' ? '' : 'secondary'}`} style={{ opacity: chartType === 'protein' ? 1 : 0.6 }} onClick={() => setChartType('protein')}>Protein</button>
                  <button className={`cta-btn small-btn ${chartType === 'weight' ? '' : 'secondary'}`} style={{ opacity: chartType === 'weight' ? 1 : 0.6 }} onClick={() => setChartType('weight')}>Weight</button>
                </div>

                <div className="chart-container" style={{ height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={clientHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none' }} />
                      
                      {chartType === 'calories' && (
                        <>
                          <Line type="monotone" dataKey="calories" stroke="#3b82f6" strokeWidth={3} name="Intake" />
                          <Line type="monotone" dataKey="targetCalories" stroke="#10b981" strokeDasharray="5 5" name="Target" />
                        </>
                      )}
                      {chartType === 'protein' && (
                        <>
                          <Line type="monotone" dataKey="protein" stroke="#3b82f6" strokeWidth={3} name="Protein Intake" />
                          <Line type="monotone" dataKey="targetProtein" stroke="#10b981" strokeDasharray="5 5" name="Target" />
                        </>
                      )}
                      {chartType === 'weight' && (
                        <Line type="monotone" dataKey="weight" stroke="#e11d48" strokeWidth={3} name="Weight (kg)" />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <header className="dashboard-header">
              <h2>Welcome, Trainer {currentUser.name}!</h2>
              <p>Manage your clients, verify verification statuses, and review logs.</p>
            </header>

            {progressReviews.length > 0 && (
              <div className="card" style={{ marginBottom: '1.5rem' }}>
                <h3>Progress Photo Reviews</h3>
                <div style={{ display: 'grid', gap: '1rem', marginTop: '1rem' }}>
                  {progressReviews.map(review => {
                    const client = review.userId || {};
                    const isPending = review.reviewStatus === 'pending';
                    const statusColor = review.reviewStatus === 'verified'
                      ? '#10b981'
                      : review.reviewStatus === 'rejected'
                        ? '#ef4444'
                        : '#f59e0b';

                    return (
                      <div key={review._id} style={{ padding: '1rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(0,0,0,0.18)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                          <div>
                            <strong>{client.name || 'Client'} - {review.month}</strong>
                            <p style={{ margin: '0.25rem 0', color: '#94a3b8', fontSize: '0.9rem' }}>
                              {client.email || 'No email'} | Weight: {review.weight || 'N/A'} kg
                            </p>
                            <p style={{ margin: 0, color: statusColor, fontWeight: 600, fontSize: '0.9rem' }}>
                              {review.reviewStatus === 'pending' ? 'Pending review' : review.reviewStatus}
                            </p>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              className="cta-btn small-btn"
                              disabled={!isPending}
                              onClick={() => handleReviewProgressPhoto(review._id, 'verified')}
                              style={{ background: '#10b981', opacity: isPending ? 1 : 0.6 }}
                            >
                              Verify
                            </button>
                            <button
                              className="cta-btn small-btn"
                              disabled={!isPending}
                              onClick={() => handleReviewProgressPhoto(review._id, 'rejected')}
                              style={{ background: '#ef4444', opacity: isPending ? 1 : 0.6 }}
                            >
                              Reject
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
                          {review.frontPhoto && <img src={review.frontPhoto} alt="Front progress" style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '8px' }} />}
                          {review.sidePhoto && <img src={review.sidePhoto} alt="Side progress" style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '8px' }} />}
                          {review.backPhoto && <img src={review.backPhoto} alt="Back progress" style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '8px' }} />}
                        </div>

                        {review.notes && <p style={{ margin: '0.75rem 0 0', color: '#cbd5e1' }}><strong>Client notes:</strong> {review.notes}</p>}
                        {review.trainerFeedback && <p style={{ margin: '0.5rem 0 0', color: '#cbd5e1' }}><strong>Your feedback:</strong> {review.trainerFeedback}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {priorityRequests.length > 0 && (
              <div className="card" style={{ marginBottom: '1.5rem', borderLeft: '4px solid #f59e0b' }}>
                <h3 style={{ color: '#f59e0b' }}>⭐ Priority Bookings (Paid Sessions)</h3>
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {priorityRequests.map(c => (
                    <li key={c._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderBottom: '1px solid var(--glass-border)' }}>
                      <div>
                        <strong>{c.name}</strong>
                        <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>{c.email}</p>
                      </div>
                      <button className="cta-btn small-btn" onClick={() => handleViewClientProgress(c)}>
                        📈 View Progress
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="dashboard-grid">
              <div className="card">
                <h3>🤝 Hire Requests</h3>
                {clientRequests.length === 0 ? <p className="text-muted">No pending hire requests.</p> : (
                  <ul style={{ listStyle: 'none', padding: 0 }}>
                    {clientRequests.map(c => (
                      <li key={c._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderBottom: '1px solid var(--glass-border)' }}>
                        <div>
                          <strong>{c.name}</strong>
                          <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>{c.email}</p>
                        </div>
                        <button className="cta-btn small-btn" onClick={() => handleAcceptClient(c._id)}>Accept</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="card">
                <h3>👥 My Clients</h3>
                {clients.length === 0 ? <p className="text-muted">No accepted clients yet.</p> : (
                  <ul style={{ listStyle: 'none', padding: 0 }}>
                    {clients.map(c => (
                      <li key={c._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderBottom: '1px solid var(--glass-border)' }}>
                        <div>
                          <strong>{c.name}</strong>
                          <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>{c.email}</p>
                        </div>
                        <button className="cta-btn small-btn" onClick={() => handleViewClientProgress(c)}>
                          📈 View Progress
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Regular User Dashboard render (with complete logs and charts)
  return (
    <div className="dashboard-container">
      {analytics && (
        <div className="dashboard-overview" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            <h4>Weekly Consistency</h4>
            <p className="stat-value">{analytics.workoutConsistency ?? '—'}</p>
          </div>
          <div className="card" style={{ padding: '1.25rem' }}>
            <h4>Weight Trend</h4>
            <p className="stat-value">{analytics.weightTrend?.length ?? 0}</p>
          </div>
          <div className="card" style={{ padding: '1.25rem' }}>
            <h4>Recent Calories</h4>
            <p className="stat-value">{analytics.caloriesTrend?.length ?? 0}</p>
          </div>
        </div>
      )}

      {subscription && (
        <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3>Active Subscription</h3>
              <p style={{ margin: '0.25rem 0 0', color: '#94a3b8' }}>{subscription.planType} plan • ₹{subscription.amount}</p>
            </div>
            <button className="cta-btn small-btn" onClick={handleCancelSubscription} style={{ background: '#ef4444' }}>
              Cancel Plan
            </button>
          </div>
          <p style={{ marginTop: '1rem' }}>Valid until: {new Date(subscription.endDate).toLocaleDateString()}</p>
        </div>
      )}
      <header className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>Welcome, {currentUser.name}!</h2>
          <p>Monitor your intake, weight, workouts, and sleep metrics.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.9rem', color: '#94a3b8' }}>Date:</label>
          <input 
            type="date" 
            value={logDate} 
            onChange={(e) => setLogDate(e.target.value)} 
            style={{ padding: '0.5rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px', outline: 'none' }}
          />
        </div>
      </header>

      {successMsg && <p className="alert-msg" style={{ background: 'rgba(16,185,129,0.1)', borderLeft: '4px solid #10b981', color: '#10b981', marginBottom: '1.5rem' }}>{successMsg}</p>}
      {errorMsg && <p className="alert-msg" style={{ marginBottom: '1.5rem' }}>{errorMsg}</p>}
      
      <div className="dashboard-grid">
        {/* Left Column: Food Entry & Lists */}
        <div className="card">
          <h3>Daily Nutrition Logs</h3>
          <form className="food-form" onSubmit={handleAddFood}>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text" 
                placeholder="Find item (e.g. apple, chicken breast)" 
                value={foodQuery} 
                onChange={(e) => setFoodQuery(e.target.value)} 
                required 
                disabled={isLoading}
                style={{ flex: 3 }}
              />
              <input 
                type="number" 
                placeholder="Qty" 
                value={quantity} 
                min="1"
                onChange={(e) => setQuantity(Number(e.target.value))} 
                required 
                disabled={isLoading}
                style={{ flex: 1 }}
              />
            </div>
            <button type="submit" className="cta-btn small-btn" disabled={isLoading}>
              {isLoading ? 'Searching...' : 'Add Food'}
            </button>
          </form>

          <div className="food-list">
            <h4>Items Logged for Selected Day</h4>
            {foodItems.length === 0 ? <p className="text-muted">No foods logged yet.</p> : (
              <ul>
                {foodItems.map((item, index) => (
                  <li key={index} className="food-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span>{item.name}</span>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>
                        P: {item.protein}g | C: {item.carbs}g | F: {item.fats}g
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span>{item.calories} kcal</span>
                      <button 
                        type="button" 
                        onClick={() => handleRemoveFood(index)}
                        style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '1.1rem', fontWeight: 'bold' }}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Middle Column: Daily Health Metrics */}
        <div className="card">
          <h3>Daily Health Metrics</h3>
          <div className="food-form" style={{ gap: '0.75rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Weight (kg)</label>
              <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Water Intake (ml)</label>
              <input type="number" step="50" value={water} onChange={(e) => setWater(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Sleep Duration (hours)</label>
              <input type="number" step="0.5" value={sleep} onChange={(e) => setSleep(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Steps walked</label>
              <input type="number" value={steps} onChange={(e) => setSteps(Number(e.target.value))} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
              <input 
                type="checkbox" 
                id="workoutCheck" 
                checked={workoutCompleted} 
                onChange={(e) => setWorkoutCompleted(e.target.checked)} 
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <label htmlFor="workoutCheck" style={{ fontSize: '0.95rem', cursor: 'pointer', fontWeight: '500' }}>
                🏋️ Workout Completed Today
              </label>
            </div>
            <button type="button" className="cta-btn small-btn w-full" style={{ marginTop: '1rem' }} onClick={handleSaveDailyLog}>
              💾 Save Daily Log & Stats
            </button>
          </div>
        </div>
      </div>

      {/* Progress Charts & Summary */}
      <div className="card" style={{ marginTop: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <h3>Daily Target & Progression Trends</h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className={`cta-btn small-btn ${chartType === 'calories' ? '' : 'secondary'}`} style={{ opacity: chartType === 'calories' ? 1 : 0.6 }} onClick={() => setChartType('calories')}>Calories</button>
            <button className={`cta-btn small-btn ${chartType === 'protein' ? '' : 'secondary'}`} style={{ opacity: chartType === 'protein' ? 1 : 0.6 }} onClick={() => setChartType('protein')}>Protein</button>
            <button className={`cta-btn small-btn ${chartType === 'weight' ? '' : 'secondary'}`} style={{ opacity: chartType === 'weight' ? 1 : 0.6 }} onClick={() => setChartType('weight')}>Weight</button>
          </div>
        </div>

        <div className="summary-stats" style={{ marginBottom: '2.5rem' }}>
          <div className={`stat ${totals.calories > targets.calories ? 'warning' : ''}`}>
            <label>Calories Intake</label>
            <span>{totals.calories} / {targets.calories} kcal</span>
          </div>
          <div className={`stat ${totals.protein < targets.protein ? 'danger' : ''}`}>
            <label>Protein Intake</label>
            <span>{totals.protein} / {targets.protein}g</span>
          </div>
          <div className="stat">
            <label>Carbs Intake</label>
            <span>{totals.carbs} / {targets.carbs}g</span>
          </div>
          <div className="stat">
            <label>Fats Intake</label>
            <span>{totals.fats} / {targets.fats}g</span>
          </div>
        </div>

        {/* Progression Line Graph */}
        <div className="chart-container" style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={historyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="date" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none' }} />
              
              {chartType === 'calories' && (
                <>
                  <Line type="monotone" dataKey="calories" stroke="#3b82f6" strokeWidth={3} name="Intake" />
                  <Line type="monotone" dataKey="targetCalories" stroke="#10b981" strokeDasharray="5 5" name="Target" />
                </>
              )}
              {chartType === 'protein' && (
                <>
                  <Line type="monotone" dataKey="protein" stroke="#3b82f6" strokeWidth={3} name="Protein Intake" />
                  <Line type="monotone" dataKey="targetProtein" stroke="#10b981" strokeDasharray="5 5" name="Target" />
                </>
              )}
              {chartType === 'weight' && (
                <Line type="monotone" dataKey="weight" stroke="#e11d48" strokeWidth={3} name="Weight (kg)" />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
