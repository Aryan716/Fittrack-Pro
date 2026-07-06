import { useState, useEffect } from 'react';
import axios from 'axios';
import '../index.css';

function MealPlans() {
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
    { dayName: 'Monday', meals: [
      { mealType: 'Breakfast', items: [{ name: '', calories: 0, protein: 0, carbs: 0, fats: 0 }] }
    ]}
  ]);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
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
      const res = await axios.get(`/meal/client/${clientId}`);
      setActivePlan(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTrainerClients = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`/users/trainer-data/${currentUserId}`);
      const list = [...(res.data.priorityRequests || []), ...(res.data.clients || [])];
      const uniqueList = list.filter((c, i, self) => self.findIndex(t => t._id === c._id) === i);
      setClientsList(uniqueList);
      if (uniqueList.length > 0) {
        setSelectedClient(uniqueList[0]);
        fetchClientPlan(uniqueList[0]._id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleClientChange = (e) => {
    const client = clientsList.find(c => c._id === e.target.value);
    setSelectedClient(client);
    fetchClientPlan(client._id);
  };

  const handleToggleMealItem = async (dayId, mealTypeId, itemId, completed) => {
    try {
      const res = await axios.put('/meal/complete-item', {
        planId: activePlan._id, dayId, mealTypeId, itemId, completed
      });
      setActivePlan(res.data);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to update meal completion.');
    }
  };

  // --- Builder helpers ---
  const handleAddDay = () => {
    const dayNames = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
    setNewPlanDays([...newPlanDays, {
      dayName: dayNames[newPlanDays.length % 7] || `Day ${newPlanDays.length + 1}`,
      meals: [{ mealType: 'Breakfast', items: [{ name: '', calories: 0, protein: 0, carbs: 0, fats: 0 }] }]
    }]);
  };
  const handleRemoveDay = (idx) => setNewPlanDays(newPlanDays.filter((_, i) => i !== idx));
  const handleDayNameChange = (idx, val) => { const d = [...newPlanDays]; d[idx].dayName = val; setNewPlanDays(d); };

  const handleAddMealType = (dayIdx) => {
    const d = [...newPlanDays];
    d[dayIdx].meals.push({ mealType: 'Snack', items: [{ name: '', calories: 0, protein: 0, carbs: 0, fats: 0 }] });
    setNewPlanDays(d);
  };
  const handleRemoveMealType = (dayIdx, mealIdx) => {
    const d = [...newPlanDays];
    d[dayIdx].meals = d[dayIdx].meals.filter((_, i) => i !== mealIdx);
    setNewPlanDays(d);
  };
  const handleMealTypeChange = (dayIdx, mealIdx, val) => {
    const d = [...newPlanDays];
    d[dayIdx].meals[mealIdx].mealType = val;
    setNewPlanDays(d);
  };

  const handleAddItem = (dayIdx, mealIdx) => {
    const d = [...newPlanDays];
    d[dayIdx].meals[mealIdx].items.push({ name: '', calories: 0, protein: 0, carbs: 0, fats: 0 });
    setNewPlanDays(d);
  };
  const handleRemoveItem = (dayIdx, mealIdx, itemIdx) => {
    const d = [...newPlanDays];
    d[dayIdx].meals[mealIdx].items = d[dayIdx].meals[mealIdx].items.filter((_, i) => i !== itemIdx);
    setNewPlanDays(d);
  };
  const handleItemChange = (dayIdx, mealIdx, itemIdx, field, value) => {
    const d = [...newPlanDays];
    d[dayIdx].meals[mealIdx].items[itemIdx][field] = value;
    setNewPlanDays(d);
  };

  const handleAssignPlan = async (e) => {
    e.preventDefault();
    setSuccessMsg(''); setErrorMsg('');
    if (!selectedClient) { setErrorMsg('No client selected.'); return; }
    try {
      const res = await axios.post('/meal', {
        clientId: selectedClient._id, title: newPlanTitle, description: newPlanDesc, days: newPlanDays
      });
      setSuccessMsg(`Meal plan "${newPlanTitle}" assigned to ${selectedClient.name}!`);
      setActivePlan(res.data);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to assign meal plan.');
    }
  };

  if (loading) return <div className="home-container"><p>Loading Meal Plans...</p></div>;

  return (
    <div className="dashboard-container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem' }}>
      <header className="dashboard-header">
        <h2>Meal Planner</h2>
        <p>Balanced nutrition plans created by your trainer.</p>
      </header>

      {successMsg && <p className="alert-msg" style={{ background: 'rgba(16,185,129,0.1)', borderLeft: '4px solid #10b981', color: '#10b981', marginBottom: '1.5rem' }}>{successMsg}</p>}
      {errorMsg && <p className="alert-msg" style={{ marginBottom: '1.5rem' }}>{errorMsg}</p>}

      {user?.role === 'trainer' && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h3>Select Client</h3>
          <select onChange={handleClientChange} value={selectedClient?._id || ''}
            style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px', marginTop: '0.5rem' }}>
            {clientsList.map(c => <option key={c._id} value={c._id} style={{ color: 'black' }}>{c.name}</option>)}
            {clientsList.length === 0 && <option value="" style={{ color: 'black' }}>No clients</option>}
          </select>
        </div>
      )}

      <div className="dashboard-grid" style={{ gridTemplateColumns: user.role === 'trainer' ? '1fr 1fr' : '1fr' }}>
        {/* Active Plan View */}
        <div className="card">
          <h3>{user.role === 'trainer' ? "Client's Active Meal Plan" : 'My Active Meal Plan'}</h3>
          {activePlan ? (
            <div>
              <h4 style={{ fontSize: '1.3rem', marginBottom: '0.5rem' }}>{activePlan.title}</h4>
              {activePlan.description && <p style={{ color: '#94a3b8', marginBottom: '1.5rem' }}>{activePlan.description}</p>}
              
              {activePlan.days.map(day => (
                <div key={day._id} style={{ border: '1px solid var(--glass-border)', padding: '1rem', borderRadius: '8px', background: 'rgba(0,0,0,0.1)', marginBottom: '1rem' }}>
                  <strong style={{ color: 'var(--primary-color)', fontSize: '1.1rem' }}>{day.dayName}</strong>
                  {day.meals.map(meal => (
                    <div key={meal._id} style={{ marginTop: '0.75rem', paddingLeft: '0.75rem', borderLeft: '2px solid var(--glass-border)' }}>
                      <strong style={{ color: '#f59e0b', fontSize: '0.95rem' }}>{meal.mealType}</strong>
                      {meal.items.map(item => (
                        <div key={item._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {user.role === 'user' && (
                              <input type="checkbox" checked={item.completed}
                                onChange={(e) => handleToggleMealItem(day._id, meal._id, item._id, e.target.checked)}
                                style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
                            )}
                            <span style={{ color: item.completed ? '#64748b' : 'white', textDecoration: item.completed ? 'line-through' : 'none' }}>
                              {item.name}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                            {item.calories} kcal | P:{item.protein}g C:{item.carbs}g F:{item.fats}g
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted" style={{ textAlign: 'center', padding: '3rem' }}>
              {user.role === 'trainer' ? 'No meal plan assigned to this client yet.' : 'Your trainer has not assigned a meal plan yet.'}
            </p>
          )}
        </div>

        {/* Trainer: Builder */}
        {user.role === 'trainer' && selectedClient && (
          <div className="card">
            <h3>Create & Assign Meal Plan</h3>
            <form onSubmit={handleAssignPlan} className="food-form" style={{ marginTop: '1rem' }}>
              <input type="text" placeholder="Plan Title" value={newPlanTitle} onChange={(e) => setNewPlanTitle(e.target.value)} required />
              <input type="text" placeholder="Description (optional)" value={newPlanDesc} onChange={(e) => setNewPlanDesc(e.target.value)} />

              {newPlanDays.map((day, dayIdx) => (
                <div key={dayIdx} style={{ border: '1px solid var(--glass-border)', padding: '1rem', borderRadius: '8px', background: 'rgba(0,0,0,0.1)', marginTop: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <input type="text" placeholder="Day Name" value={day.dayName} onChange={(e) => handleDayNameChange(dayIdx, e.target.value)} required style={{ flex: 1, padding: '0.5rem' }} />
                    <button type="button" className="cta-btn small-btn" style={{ background: '#ef4444' }} onClick={() => handleRemoveDay(dayIdx)}>×</button>
                  </div>

                  {day.meals.map((meal, mealIdx) => (
                    <div key={mealIdx} style={{ marginBottom: '0.75rem', paddingLeft: '0.5rem', borderLeft: '2px solid var(--glass-border)' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <select value={meal.mealType} onChange={(e) => handleMealTypeChange(dayIdx, mealIdx, e.target.value)}
                          style={{ padding: '0.4rem', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px' }}>
                          {['Breakfast','Lunch','Dinner','Snack','Pre-Workout','Post-Workout'].map(t =>
                            <option key={t} value={t} style={{ color: 'black' }}>{t}</option>
                          )}
                        </select>
                        <button type="button" className="cta-btn small-btn" style={{ background: '#ef4444', padding: '0.2rem 0.4rem', fontSize: '0.75rem' }} onClick={() => handleRemoveMealType(dayIdx, mealIdx)}>Remove</button>
                      </div>

                      {meal.items.map((item, itemIdx) => (
                        <div key={itemIdx} style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                          <input type="text" placeholder="Food Name" value={item.name} onChange={(e) => handleItemChange(dayIdx, mealIdx, itemIdx, 'name', e.target.value)} required style={{ flex: 2, minWidth: '120px', padding: '0.35rem' }} />
                          <input type="number" placeholder="Cal" value={item.calories} onChange={(e) => handleItemChange(dayIdx, mealIdx, itemIdx, 'calories', Number(e.target.value))} style={{ flex: 0.6, minWidth: '50px', padding: '0.35rem' }} />
                          <input type="number" placeholder="P" value={item.protein} onChange={(e) => handleItemChange(dayIdx, mealIdx, itemIdx, 'protein', Number(e.target.value))} style={{ flex: 0.4, minWidth: '40px', padding: '0.35rem' }} />
                          <input type="number" placeholder="C" value={item.carbs} onChange={(e) => handleItemChange(dayIdx, mealIdx, itemIdx, 'carbs', Number(e.target.value))} style={{ flex: 0.4, minWidth: '40px', padding: '0.35rem' }} />
                          <input type="number" placeholder="F" value={item.fats} onChange={(e) => handleItemChange(dayIdx, mealIdx, itemIdx, 'fats', Number(e.target.value))} style={{ flex: 0.4, minWidth: '40px', padding: '0.35rem' }} />
                          <button type="button" style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontWeight: 'bold' }} onClick={() => handleRemoveItem(dayIdx, mealIdx, itemIdx)}>×</button>
                        </div>
                      ))}
                      <button type="button" className="cta-btn small-btn" style={{ background: '#3b82f6', padding: '0.2rem 0.4rem', fontSize: '0.75rem', marginTop: '0.25rem' }} onClick={() => handleAddItem(dayIdx, mealIdx)}>+ Item</button>
                    </div>
                  ))}
                  <button type="button" className="cta-btn small-btn" style={{ background: '#f59e0b', marginTop: '0.5rem' }} onClick={() => handleAddMealType(dayIdx)}>+ Meal Slot</button>
                </div>
              ))}

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                <button type="button" className="cta-btn small-btn" style={{ background: '#10b981' }} onClick={handleAddDay}>+ Add Day</button>
                <button type="submit" className="cta-btn small-btn w-full">Assign Meal Plan</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default MealPlans;
