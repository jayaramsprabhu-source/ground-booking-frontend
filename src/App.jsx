import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import TeamsPage from './TeamsPage';
import BookingsPage from './BookingsPage';
import PaymentsPage from './PaymentsPage';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <nav className="top-nav">
        <div className="nav-brand">GEM The Game</div>
        <div className="nav-links">
          <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            Teams
          </NavLink>
          <NavLink to="/bookings" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            Bookings
          </NavLink>
          <NavLink to="/payments" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            Payments
          </NavLink>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<TeamsPage />} />
        <Route path="/bookings" element={<BookingsPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
