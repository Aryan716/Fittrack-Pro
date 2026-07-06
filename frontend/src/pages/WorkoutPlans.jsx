import { useState, useEffect } from 'react';
import axios from 'axios';
import '../index.css';

function WorkoutPlans() {
  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;
  const currentUserId = user?.id || '';

  const [activePlan, setActivePlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Trainer States
  const [clientsList, setClientsList] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanDesc, setNewPlanDesc] = useState('');
  const [newPlanDays, setNewPlanDays] = useState([
    { dayName: 'Day 1: Push Day', exercises: [{ name: '', sets: 3, reps: 10, weight: 0, notes: '' }] }
  ]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    if (user.role === 'user') {
      fetchClientPlan(currentUserId);
    } else if (user.role === 'trainer') {
      fetchTrainerClients();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchClientPlan = async (clientId) => {
    try {
      setLoading(true);
      const res = await axios.get(`/workout/client/${clientId}`);
      setActivePlan(res.data);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to load workout plan.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTrainerClients = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`/users/trainer-data/${currentUserId}`);
      const list = [...(res.data.priorityRequests || []), ...(res.data.clients || [])];
      
      // Deduplicate
      const uniqueList = list.filter((c, index, self) => self.findIndex(t => t._id === c._id) === index);
      setClientsList(uniqueList);
      
      if (uniqueList.length > 0) {
        setSelectedClient(uniqueList[0]);
        fetchClientPlan(uniqueList[0]._id);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to load client listings.');
    } finally {
      setLoading(false);
    }
  };

  // When trainer switches client
  const handleClientChange = (e) => {
    const client = clientsList.find(c => c._id === e.target.value);
    setSelectedClient(client);
    fetchClientPlan(client._id);
  };

  // Client checks off an exercise
  const handleToggleExercise = async (dayId, exerciseId, isCompleted) => {
    try {
      const res = await axios.put('/workout/complete-exercise', {
        planId: activePlan._id,
        dayId,
        exerciseId,
        completed: isCompleted
      });
      setActivePlan(res.data);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to update exercise completion.');
    }
  };

  // Trainer forms actions
  const handleAddDay = () => {
    setNewPlanDays([...newPlanDays, { dayName: `Day ${newPlanDays.length + 1}`, exercises: [{ name: '', sets: 3, reps: 10, weight: 0, notes: '' }] }]);
  };

  const handleRemoveDay = (dayIdx) => {
    setNewPlanDays(newPlanDays.filter((_, idx) => idx !== dayIdx));
  };

  const handleDayNameChange = (dayIdx, value) => {
    const updated = [...newPlanDays];
    updated[dayIdx].dayName = value;
    setNewPlanDays(updated);
  };

  const handleAddExercise = (dayIdx) => {
    const updated = [...newPlanDays];
    updated[dayIdx].exercises.push({ name: '', sets: 3, reps: 10, weight: 0, notes: '' });
    setNewPlanDays(updated);
  };

  const handleRemoveExercise = (dayIdx, exIdx) => {
    const updated = [...newPlanDays];
    updated[dayIdx].exercises = updated[dayIdx].exercises.filter((_, idx) => idx !== exIdx);
    setNewPlanDays(updated);
  };

  const handleExerciseChange = (dayIdx, exIdx, field, value) => {
    const updated = [...newPlanDays];
    updated[dayIdx].exercises[exIdx][field] = value;
    setNewPlanDays(updated);
  };

  const handleAssignPlan = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');
    if (!selectedClient) {
      setErrorMsg('No client selected.');
      return;
    }

    try {
      const res = await axios.post('/workout', {
        clientId: selectedClient._id,
        title: newPlanTitle,
        description: newPlanDesc,
        days: newPlanDays
      });
      setSuccessMsg(`Workout plan "${newPlanTitle}" successfully assigned to ${selectedClient.name}!`);
      setActivePlan(res.data);
      // Reset form
      setNewPlanTitle('');
      setNewPlanDesc('');
      setNewPlanDays([{ dayName: 'Day 1: Push Day', exercises: [{ name: '', sets: 3, reps: 10, weight: 0, notes: '' }] }]);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to assign plan.');
    }
  };

  // Progress metrics helper
  const getPlanProgress = (plan) => {
    if (!plan || !plan.days) return 0;
    let total = 0;
    let completed = 0;
    plan.days.forEach(day => {
      day.exercises.forEach(ex => {
        total++;
        if (ex.completed) completed++;
      });
    });
    return total === 0 ? 0 : Math.round((completed / total) * 100);
  };

  if (loading) {
    return <div className="home-container"><p>Loading Workout Plans...</p></div>;
  }

  return (
    <div className="dashboard-container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem' }}>
      <header className="dashboard-header">
        <h2>Workout Planner</h2>
        <p>Design, track, and complete fitness goals.</p>
      </header>

      {successMsg && <p className="alert-msg" style={{ background: 'rgba(16,185,129,0.1)', borderLeft: '4px solid #10b981', color: '#10b981', marginBottom: '1.5rem' }}>{successMsg}</p>}
      {errorMsg && <p className="alert-msg" style={{ marginBottom: '1.5rem' }}>{errorMsg}</p>}

      {user?.role === 'trainer' && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h3>Client Selector & Creation Portal</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', marginTop: '1rem', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '250px' }}>
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Select Client:</label>
              <select 
                onChange={handleClientChange} 
                value={selectedClient?._id || ''}
                style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px' }}
              >
                {clientsList.map(c => (
                  <option key={c._id} value={c._id} style={{ color: 'black' }}>{c.name} ({c.email})</option>
                ))}
                {clientsList.length === 0 && <option value="" style={{ color: 'black' }}>No clients available</option>}
              </select>
            </div>
            {selectedClient && (
              <div style={{ color: '#10b981', fontWeight: 'bold' }}>
                Currently reviewing: {selectedClient.name}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="dashboard-grid" style={{ gridTemplateColumns: user.role === 'trainer' ? '1fr 1fr' : '1fr' }}>
        
        {/* Left Side: Active Plan Display (User's plan or selected client's plan) */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
            <h3>{user.role === 'trainer' ? `Active Plan for Client` : 'My Active Workout Plan'}</h3>
            {activePlan && (
              <span style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6', padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 'bold' }}>
                Progress: {getPlanProgress(activePlan)}%
              </span>
            )}
          </div>

          {activePlan ? (
            <div>
              <h4 style={{ fontSize: '1.4rem', color: 'white', marginBottom: '0.5rem' }}>{activePlan.title}</h4>
              {activePlan.description && <p style={{ color: '#94a3b8', fontSize: '0.95rem', marginBottom: '1.5rem' }}>{activePlan.description}</p>}
              
              {/* Progress bar */}
              <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden', marginBottom: '2rem' }}>
                <div style={{ width: `${getPlanProgress(activePlan)}%`, height: '100%', background: 'linear-gradient(to right, var(--primary-color), var(--accent-color))', transition: 'width 0.3s' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {activePlan.days.map((day, dayIdx) => (
                  <div key={day._id} style={{ border: '1px solid var(--glass-border)', padding: '1rem', borderRadius: '8px', background: 'rgba(0,0,0,0.1)' }}>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--primary-color)', display: 'block', marginBottom: '0.75rem' }}>
                      {day.dayName}
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {day.exercises.map((ex) => (
                        <div key={ex._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem', background: 'rgba(255,255,255,0.02)', borderRadius: '4px', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            {user.role === 'user' && (
                              <input 
                                type="checkbox" 
                                checked={ex.completed} 
                                onChange={(e) => handleToggleExercise(day._id, ex._id, e.target.checked)}
                                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                              />
                            )}
                            <div>
                              <span style={{ fontWeight: '600', color: ex.completed ? '#64748b' : 'white', textDecoration: ex.completed ? 'line-through' : 'none' }}>
                                {ex.name}
                              </span>
                              <span style={{ fontSize: '0.8rem', color: '#64748b', marginLeft: '0.5rem' }}>
                                {ex.sets} sets × {ex.reps} reps {ex.weight > 0 && `(₹{ex.weight} kg)`}
                              </span>
                            </div>
                          </div>
                          {ex.notes && (
                            <span style={{ fontSize: '0.8rem', color: '#cbd5e1', fontStyle: 'italic' }}>
                              Note: {ex.notes}
                            </span>
                          )}
                          {user.role === 'trainer' && (
                            <span style={{ color: ex.completed ? '#10b981' : '#f59e0b', fontSize: '0.8rem', fontWeight: 'bold' }}>
                              {ex.completed ? '✅ Done' : '🕐 Pending'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-muted" style={{ textAlign: 'center', padding: '3rem' }}>
              {user.role === 'trainer' ? 'This client does not have an active workout plan yet.' : 'Your coach has not assigned a workout plan to you yet.'}
            </p>
          )}
        </div>

        {/* Right Side: Trainer's Create & Assign Panel */}
        {user.role === 'trainer' && selectedClient && (
          <div className="card">
            <h3>Create & Assign Workout Plan</h3>
            <form onSubmit={handleAssignPlan} className="food-form" style={{ marginTop: '1rem' }}>
              <input 
                type="text" 
                placeholder="Plan Title (e.g. Summer Body Shredding)" 
                value={newPlanTitle} 
                onChange={(e) => setNewPlanTitle(e.target.value)} 
                required 
              />
              <input 
                type="text" 
                placeholder="Plan Description (optional)" 
                value={newPlanDesc} 
                onChange={(e) => setNewPlanDesc(e.target.value)} 
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
                {newPlanDays.map((day, dayIdx) => (
                  <div key={dayIdx} style={{ border: '1px solid var(--glass-border)', padding: '1rem', borderRadius: '8px', background: 'rgba(0,0,0,0.1)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <input 
                        type="text" 
                        placeholder="Day Name (e.g. Day 1: Pull Day)" 
                        value={day.dayName} 
                        onChange={(e) => handleDayNameChange(dayIdx, e.target.value)}
                        required
                        style={{ flex: 1, padding: '0.5rem' }}
                      />
                      <button type="button" className="cta-btn small-btn" style={{ background: '#ef4444' }} onClick={() => handleRemoveDay(dayIdx)}>
                        Remove Day
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {day.exercises.map((ex, exIdx) => (
                        <div key={exIdx} style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', background: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '6px' }}>
                          <input 
                            type="text" 
                            placeholder="Exercise Name" 
                            value={ex.name} 
                            onChange={(e) => handleExerciseChange(dayIdx, exIdx, 'name', e.target.value)}
                            required
                            style={{ flex: 2, minWidth: '150px', padding: '0.4rem' }}
                          />
                          <input 
                            type="number" 
                            placeholder="Sets" 
                            value={ex.sets} 
                            onChange={(e) => handleExerciseChange(dayIdx, exIdx, 'sets', Number(e.target.value))}
                            required
                            style={{ flex: 0.5, minWidth: '50px', padding: '0.4rem' }}
                          />
                          <input 
                            type="number" 
                            placeholder="Reps" 
                            value={ex.reps} 
                            onChange={(e) => handleExerciseChange(dayIdx, exIdx, 'reps', Number(e.target.value))}
                            required
                            style={{ flex: 0.5, minWidth: '50px', padding: '0.4rem' }}
                          />
                          <input 
                            type="number" 
                            placeholder="Weight (kg)" 
                            value={ex.weight} 
                            onChange={(e) => handleExerciseChange(dayIdx, exIdx, 'weight', Number(e.target.value))}
                            style={{ flex: 0.8, minWidth: '70px', padding: '0.4rem' }}
                          />
                          <input 
                            type="text" 
                            placeholder="Notes" 
                            value={ex.notes} 
                            onChange={(e) => handleExerciseChange(dayIdx, exIdx, 'notes', e.target.value)}
                            style={{ flex: 1.5, minWidth: '100px', padding: '0.4rem' }}
                          />
                          <button type="button" className="cta-btn small-btn" style={{ background: '#ef4444', padding: '0.25rem 0.5rem' }} onClick={() => handleRemoveExercise(dayIdx, exIdx)}>
                            ×
                          </button>
                        </div>
                      ))}
                      <button type="button" className="cta-btn small-btn" style={{ background: '#3b82f6', marginTop: '0.5rem' }} onClick={() => handleAddExercise(dayIdx)}>
                        + Add Exercise
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                <button type="button" className="cta-btn small-btn" style={{ background: '#10b981' }} onClick={handleAddDay}>
                  + Add Day
                </button>
                <button type="submit" className="cta-btn small-btn w-full">
                  Assign Plan to Client
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default WorkoutPlans;
