import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import '../index.css';

const CHAT_FEE = 5; // $5 chat/session fee charged to user, goes to admin
const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID;

// Load Razorpay script dynamically
const loadScript = (src) => {
  return new Promise((resolve) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

function Trainers() {
  const [trainers, setTrainers] = useState([]);
  const [bookedTrainers, setBookedTrainers] = useState(new Set()); // trainers with chat unlocked via payment
  const [hiredTrainers, setHiredTrainers] = useState(new Set()); // trainers requested via Hire
  const navigate = useNavigate();

  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  useEffect(() => {
    const fetchTrainers = async () => {
      try {
        const res = await axios.get('/users/trainers');
        setTrainers(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchTrainers();

    // Load any previously booked/hired statuses from localStorage
    const booked = JSON.parse(sessionStorage.getItem('bookedTrainers') || '[]');
    const hired = JSON.parse(sessionStorage.getItem('hiredTrainers') || '[]');
    setBookedTrainers(new Set(booked));
    setHiredTrainers(new Set(hired));
  }, []);

  // BOOK SESSION: Opens payment gateway -> on success adds user to priority list + enables chat
  const handleBookSession = async (trainer) => {
    if (!user) { alert('Please log in first.'); return; }
    if (!RAZORPAY_KEY_ID) {
      alert('Razorpay is not configured. Add VITE_RAZORPAY_KEY_ID in frontend/.env.');
      return;
    }

    const loaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    if (!loaded) { alert('Razorpay SDK failed to load. Are you online?'); return; }

    try {
      const result = await axios.post('/payment/create-order', {
        amount: CHAT_FEE,
        trainerId: trainer.id
      });

      const { amount, id: order_id, currency } = result.data;

      const options = {
        key: RAZORPAY_KEY_ID,
        amount: amount.toString(),
        currency: currency,
        name: 'FitTrack Pro',
        description: `Chat Session Fee — ${trainer.name}`,
        order_id: order_id,
        handler: async function (response) {
          try {
            // Verify payment
            await axios.post('/payment/verify', {
              razorpayPaymentId: response.razorpay_payment_id,
              razorpayOrderId: response.razorpay_order_id,
              razorpaySignature: response.razorpay_signature,
            });

            // Add user to trainer's PRIORITY requests (top of trainer list)
            await axios.post(`/users/priority-book/${trainer.id}`);

            // Unlock chat on user side immediately
            const updated = new Set([...bookedTrainers, trainer.id]);
            setBookedTrainers(updated);
            sessionStorage.setItem('bookedTrainers', JSON.stringify([...updated]));

            alert(`✅ Payment successful! Chat with ${trainer.name} is now unlocked.`);
          } catch (err) {
            console.error(err);
            alert('Payment received but verification failed. Contact support.');
          }
        },
        prefill: {
          name: user.name || '',
          email: user.email || '',
          contact: '9999999999',
        },
        theme: { color: '#6366f1' },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Could not initiate payment. Please try again.');
    }
  };

  // HIRE TRAINER: Sends a normal (non-priority) request; trainer can accept later
  const handleHireTrainer = async (trainerId) => {
    if (!user) { alert('Please log in first.'); return; }
    if (hiredTrainers.has(trainerId) || bookedTrainers.has(trainerId)) {
      alert('You already have a connection or pending request with this trainer.');
      return;
    }

    try {
      const res = await axios.post(`/users/request-trainer/${trainerId}`);

      const updated = new Set([...hiredTrainers, trainerId]);
      setHiredTrainers(updated);
      sessionStorage.setItem('hiredTrainers', JSON.stringify([...updated]));
      alert(res.data.message || 'Hire request sent! The trainer will review and accept you.');
    } catch (err) {
      console.error(err);
      alert('Failed to send request.');
    }
  };

  const handleBookAppointment = async (trainer) => {
    if (!user) { alert('Please log in first.'); return; }
    if (hiredTrainers.has(trainer._id) || bookedTrainers.has(trainer._id)) {
      alert('You already have a connection or pending request with this trainer.');
      return;
    }

    const startTime = window.prompt('Enter appointment start time (YYYY-MM-DDTHH:mm)', new Date().toISOString().slice(0, 16));
    if (!startTime) return;
    const endTime = window.prompt('Enter appointment end time (YYYY-MM-DDTHH:mm)', new Date(Date.now() + 3600000).toISOString().slice(0, 16));
    if (!endTime) return;
    const title = window.prompt('Appointment title', `Training Session with ${trainer.name}`) || `Training Session with ${trainer.name}`;
    const description = window.prompt('Appointment description', 'One-on-one trainer session via FitTrack Pro.') || 'One-on-one trainer session via FitTrack Pro.';

    try {
      await axios.post('/appointment', {
        trainerId: trainer._id,
        title,
        description,
        startTime,
        endTime
      });

      alert('Appointment request sent. The trainer will confirm it shortly.');
    } catch (err) {
      console.error(err);
      alert('Failed to book appointment.');
    }
  };

  return (
    <div className="trainers-container">
      <header className="trainers-header">
        <h2>Find Your Perfect Trainer</h2>
        <p>Book a session to unlock instant chat, or hire a trainer for a long-term plan.</p>
      </header>

      <div className="trainers-grid">
        {trainers.length === 0 ? (
          <p className="text-center w-full">No trainers registered yet.</p>
        ) : trainers.map(trainer => {
          const isBooked = bookedTrainers.has(trainer._id);
          const isHired = hiredTrainers.has(trainer._id);

          return (
            <div key={trainer._id} className="trainer-card card">
              <div
                className="trainer-img"
                style={{ backgroundImage: `url(https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=60)` }}
              />
              <div className="trainer-info">
                <h3>{trainer.name}</h3>
                <p className="specialty">{trainer.profile?.specialty || 'Certified Trainer'}</p>
                <div className="trainer-stats">
                  <span>⭐ 4.9</span>
                  <span className="price">₹{trainer.profile?.price || 50} / session</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem' }}>

                  {/* BOOK SESSION — unlocks chat immediately after payment */}
                  {isBooked ? (
                    <button
                      className="cta-btn small-btn w-full"
                      style={{ background: '#10b981' }}
                      onClick={() => navigate('/chat', { state: { trainerId: trainer._id, trainerName: trainer.name } })}
                    >
                      💬 Chat Unlocked — Open Chat
                    </button>
                  ) : (
                    <button
                      className="cta-btn small-btn w-full"
                      onClick={() => handleBookSession({ id: trainer._id, price: CHAT_FEE, name: trainer.name })}
                    >
                      📅 Book Session (Pay ₹{CHAT_FEE} to Chat)
                    </button>
                  )}

                  {/* HIRE TRAINER — sends request, trainer must accept, chat enabled after */}
                  {isHired ? (
                    <button className="cta-btn small-btn w-full" disabled style={{ background: '#334155', cursor: 'not-allowed' }}>
                      🕐 Hire Request Pending...
                    </button>
                  ) : isBooked ? null : (
                    <button
                      className="cta-btn small-btn w-full"
                      style={{ background: '#6366f1' }}
                      onClick={() => handleHireTrainer(trainer._id)}
                    >
                      🤝 Hire Trainer (Free Request)
                    </button>
                  )}

                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default Trainers;
