import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import TeamsPage from './TeamsPage';
import BookingsPage from './BookingsPage';
import InquiriesPage from './InquiriesPage';
import PaymentsPage from './PaymentsPage';
import CalendarPage from './CalendarPage';
import TournamentsPage from './TournamentsPage';
import MorePage from './MorePage';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <nav className="top-nav">
        <div className="nav-brand">GEM The Game</div>
        <div className="nav-links">
          <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Dashboard</NavLink>
          <NavLink to="/teams" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Teams</NavLink>
          <NavLink to="/inquiries" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Inquiries</NavLink>
          <NavLink to="/bookings" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Bookings</NavLink>
          <NavLink to="/calendar" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Calendar</NavLink>
          <NavLink to="/payments" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Payments</NavLink>
          <NavLink to="/tournaments" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Tournaments</NavLink>
          <NavLink to="/more" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>More</NavLink>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/inquiries" element={<InquiriesPage />} />
        <Route path="/bookings" element={<BookingsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/more" element={<MorePage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
