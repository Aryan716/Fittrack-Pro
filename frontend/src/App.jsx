import { Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Dashboard from './pages/Dashboard';
import Trainers from './pages/Trainers';
import Chat from './pages/Chat';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminDashboard from './pages/AdminDashboard';
import WorkoutPlans from './pages/WorkoutPlans';
import MealPlans from './pages/MealPlans';
import ProgressPhotos from './pages/ProgressPhotos';
import './index.css';

function Home() {
  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  return (
    <div className="home-container">
      {/* Hero Section */}
      <section className="home-hero-section">
        <header className="hero">
          <h1>Welcome to FitTrack Pro</h1>
          <p>Track your nutrition, connect with elite trainers, and achieve your goals.</p>
          {!user ? (
            <Link to="/register"><button className="cta-btn">Get Started</button></Link>
          ) : user.role === 'admin' ? (
            <Link to="/admin"><button className="cta-btn">Go to Admin Portal</button></Link>
          ) : (
            <Link to="/dashboard"><button className="cta-btn">Go to Dashboard</button></Link>
          )}
        </header>
      </section>

      {/* Benefits of Tracking Calories Section */}
      <section className="home-section benefits-section">
        <h2 className="section-title">The Power of Calorie Tracking</h2>
        <p className="section-subtitle">Understanding your daily energy intake is the single most effective tool for transforming your health. Here is why tracking matters:</p>
        <div className="benefits-grid">
          <div className="benefit-card">
            <div className="benefit-icon">⚖️</div>
            <h3>Scientifically Proven Weight Control</h3>
            <p>Weight management is a simple energy balance equation. Track your calories to systematically lose fat, gain muscle, or maintain your weight with mathematical precision.</p>
          </div>
          <div className="benefit-card">
            <div className="benefit-icon">🍎</div>
            <h3>Nutritional Awareness & Quality</h3>
            <p>Not all calories are created equal. Tracking teaches you about nutrient density, helping you choose foods that keep you full and energized instead of causing crashes.</p>
          </div>
          <div className="benefit-card">
            <div className="benefit-icon">📈</div>
            <h3>Mindfulness & Accountability</h3>
            <p>Logging your meals prevents mindless eating, makes you aware of hidden sugars and fats, and builds long-term accountability for what goes into your body.</p>
          </div>
          <div className="benefit-card">
            <div className="benefit-icon">⚡</div>
            <h3>Optimized Athletic Performance</h3>
            <p>Fuel your workouts properly by matching your calorie and macronutrient intake with your physical demands, ensuring faster recovery and peak energy levels.</p>
          </div>
        </div>
      </section>

      {/* Why Choose FitTrack Pro Section */}
      <section className="home-section why-us-section">
        <h2 className="section-title">Why Use FitTrack Pro?</h2>
        <p className="section-subtitle">We go beyond simple tracking. FitTrack Pro bridges the gap between calorie logging and professional human coaching.</p>
        <div className="why-us-grid">
          <div className="why-card">
            <div className="why-header">
              <span className="why-number">01</span>
              <h3>Elite Verified Trainers</h3>
            </div>
            <p>Work directly with real, certified personal trainers and nutrition experts. Get bespoke advice tailored exclusively to your biology and goals.</p>
          </div>
          <div className="why-card">
            <div className="why-header">
              <span className="why-number">02</span>
              <h3>Bespoke Meal & Workout Plans</h3>
            </div>
            <p>No cookie-cutter templates. Our trainers craft personalized meal logs and workout regimens updated dynamically based on your progress.</p>
          </div>
          <div className="why-card">
            <div className="why-header">
              <span className="why-number">03</span>
              <h3>Instant 1-on-1 Chat Connection</h3>
            </div>
            <p>Have questions about your diet? Chat with your trainer in real-time. Share logs, get advice, and receive motivation directly inside the app.</p>
          </div>
          <div className="why-card">
            <div className="why-header">
              <span className="why-number">04</span>
              <h3>Comprehensive Progress Suite</h3>
            </div>
            <p>Log your steps, water, sleep, foods, and even upload progress photos. Monitor your weight trend with sleek charts and watch your body transform.</p>
          </div>
        </div>
      </section>

      {/* Call to Action Footer */}
      <section className="home-cta-section">
        <div className="cta-card">
          <h2>Ready to Begin Your Journey?</h2>
          <p>Join thousands of members tracking their nutrition and working with professional coaches today.</p>
          {!user ? (
            <Link to="/register"><button className="cta-btn">Create Your Free Account</button></Link>
          ) : user.role === 'admin' ? (
            <Link to="/admin"><button className="cta-btn">Go to Admin Portal</button></Link>
          ) : (
            <Link to="/dashboard"><button className="cta-btn">Back to Dashboard</button></Link>
          )}
        </div>
      </section>
    </div>
  );
}

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const userStr = sessionStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;

  const handleLogout = async () => {
    try {
      await axios.post('/auth/logout');
    } catch (err) {
      console.error('Logout request failed', err);
    }
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('token');
    navigate('/login');
  };

  // Helper: add 'active' class when on that route
  const navLink = (to, label) => (
    <li>
      <Link
        to={to}
        className={location.pathname === to ? 'nav-active' : ''}
      >
        {label}
      </Link>
    </li>
  );

  return (
    <div className="app-container">
      <nav className="navbar">
        <Link to="/" className="logo" style={{ textDecoration: 'none' }}>FitTrack Pro</Link>
        <ul className="nav-links">
          {navLink('/', 'Home')}

          {/* Logged-in shared links */}
          {user && user.role !== 'admin' && navLink('/dashboard', 'Dashboard')}
          {user && navLink('/chat', 'Chat')}

          {/* Client-only links */}
          {user && user.role === 'user' && navLink('/trainers', 'Trainers')}
          {user && user.role === 'user' && navLink('/progress', 'Progress')}

          {/* Trainer + client links */}
          {user && user.role !== 'admin' && navLink('/workout', 'Workout')}
          {user && user.role !== 'admin' && navLink('/meal', 'Meals')}

          {/* Admin link */}
          {user?.role === 'admin' && navLink('/admin', 'Admin')}

          {/* Auth links */}
          {!user ? (
            <>
              {navLink('/login', 'Login')}
              {navLink('/register', 'Register')}
            </>
          ) : (
            <li>
              <button id="logout-btn" onClick={handleLogout}>Logout</button>
            </li>
          )}
        </ul>
      </nav>
      <main>
        <Routes>
          <Route path="/"          element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/trainers"  element={<Trainers />} />
          <Route path="/chat"      element={<Chat />} />
          <Route path="/login"     element={<Login />} />
          <Route path="/register"  element={<Register />} />
          <Route path="/admin"     element={<AdminDashboard />} />
          <Route path="/workout"   element={<WorkoutPlans />} />
          <Route path="/meal"      element={<MealPlans />} />
          <Route path="/progress"  element={<ProgressPhotos />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;

