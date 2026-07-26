import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const API = 'http://localhost:5001/api';

function getISTNow() {
  const now = new Date();
  return new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
}

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfWeek(d) {
  const day = d.getDay();
  const diff = d.getDate() - day;
  return new Date(d.getFullYear(), d.getMonth(), diff);
}

function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function to12Hour(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function bookingTotalFee(b) {
  return (parseFloat(b.team_fee) || 0) + (parseFloat(b.opponent_fee) || 0);
}

function bookingTotalBalance(b) {
  return (parseFloat(b.team_balance) || 0) + (parseFloat(b.opponent_balance) || 0);
}

function DashboardPage() {
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('today');

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [tRes, bRes, pRes, eRes, trRes, iRes] = await Promise.all([
          axios.get(`${API}/teams`),
          axios.get(`${API}/bookings`),
          axios.get(`${API}/payments`),
          axios.get(`${API}/expenses`),
          axios.get(`${API}/tournaments`),
          axios.get(`${API}/inquiries`)
        ]);
        setTeams(tRes.data);
        setBookings(bRes.data);
        setPayments(pRes.data);
        setExpenses(eRes.data);
        setTournaments(trRes.data);
        setInquiries(iRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const istNow = getISTNow();
  const todayKey = formatDate(istNow);

  const periodRange = (() => {
    if (period === 'today') return { from: todayKey, to: todayKey };
    if (period === 'week') return { from: formatDate(startOfWeek(istNow)), to: todayKey };
    if (period === 'month') return { from: formatDate(startOfMonth(istNow)), to: todayKey };
    return { from: todayKey, to: todayKey };
  })();

  const inRange = (dateStr) => {
    if (!dateStr) return false;
    const d = dateStr.substring(0, 10);
    return d >= periodRange.from && d <= periodRange.to;
  };

  const periodRevenue = payments
    .filter((p) => inRange(p.payment_date))
    .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

  const periodExpenses = expenses
    .filter((e) => inRange(e.date))
    .reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);

  const periodNet = periodRevenue - periodExpenses;

  const periodBookingsCount = bookings.filter(
    (b) => inRange(b.date) && b.status !== 'Cancelled'
  ).length;

  const todaysBookings = bookings
    .filter((b) => b.date && b.date.substring(0, 10) === todayKey && b.status !== 'Cancelled')
    .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

  const openInquiriesCount = inquiries.filter((i) => i.status === 'Open').length;

  const pendingBookings = bookings.filter(
    (b) => bookingTotalBalance(b) > 0 && b.status !== 'Cancelled'
  );
  const totalPending = pendingBookings.reduce((sum, b) => sum + bookingTotalBalance(b), 0);

  const upcomingTournaments = tournaments
    .filter((t) => t.status !== 'Completed')
    .slice(0, 4);

  if (loading) {
    return (
      <div className="page-container">
        <h1 className="page-title">Dashboard</h1>
        <div className="card">Loading...</div>
      </div>
    );
  }

  const periodLabel = period === 'today' ? "Today's" : period === 'week' ? 'This Week\'s' : 'This Month\'s';

  return (
    <div className="page-container">
      <h1 className="page-title">Dashboard</h1>

      <div className="date-filter-row" style={{ marginBottom: 14 }}>
        <button className={period === 'today' ? 'chip active' : 'chip'} onClick={() => setPeriod('today')}>Today</button>
        <button className={period === 'week' ? 'chip active' : 'chip'} onClick={() => setPeriod('week')}>This Week</button>
        <button className={period === 'month' ? 'chip active' : 'chip'} onClick={() => setPeriod('month')}>This Month</button>
      </div>

      <div className="dash-summary-cards">
        <div className="summary-card cash">
          <div className="summary-label">{periodLabel} Revenue</div>
          <div className="summary-value">₹{periodRevenue.toFixed(2)}</div>
        </div>
        <div className="summary-card digital">
          <div className="summary-label">{periodLabel} Expenses</div>
          <div className="summary-value">₹{periodExpenses.toFixed(2)}</div>
        </div>
        <div className={`summary-card ${periodNet >= 0 ? 'total' : ''}`} style={periodNet < 0 ? { backgroundColor: '#ffe3e3', borderColor: '#ffc9c9' } : {}}>
          <div className="summary-label">Net {period === 'today' ? 'Today' : period === 'week' ? 'This Week' : 'This Month'}</div>
          <div className="summary-value" style={periodNet < 0 ? { color: '#c92a2a' } : {}}>
            ₹{periodNet.toFixed(2)}
          </div>
        </div>
        <div className="summary-card count">
          <div className="summary-label">Open Inquiries</div>
          <div className="summary-value">{openInquiriesCount}</div>
        </div>
      </div>

      <div className="layout-row">
        <div className="card list-card">
          <h2>Today's Schedule</h2>
          {todaysBookings.length === 0 ? (
            <div className="empty-day-msg">No bookings scheduled for today</div>
          ) : (
            <div className="day-bookings-list">
              {todaysBookings.map((b) => (
                <div key={b.id} className="day-booking-item">
                  <div className="day-booking-time">
                    {to12Hour(b.start_time?.substring(0,5))} – {to12Hour(b.end_time?.substring(0,5))}
                  </div>
                  <div className="day-booking-main">
                    <strong>{b.team_name}{b.opponent_team_name ? ` vs ${b.opponent_team_name}` : ''}</strong>
                    <span className="day-booking-sub">{b.format} · {b.ground}</span>
                  </div>
                  <span className={`status-badge status-${(b.status || '').replace(/\s/g, '').toLowerCase()}`}>
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card form-card">
          <h2>Quick Actions</h2>
          <div className="quick-actions">
            <button className="quick-action-btn" onClick={() => navigate('/teams')}>Add Team</button>
            <button className="quick-action-btn" onClick={() => navigate('/inquiries')}>Log Inquiry</button>
            <button className="quick-action-btn" onClick={() => navigate('/bookings')}>New Booking</button>
            <button className="quick-action-btn" onClick={() => navigate('/payments')}>View Payments</button>
            <button className="quick-action-btn" onClick={() => navigate('/tournaments')}>Manage Tournaments</button>
            <button className="quick-action-btn" onClick={() => navigate('/calendar')}>View Calendar</button>
            <button className="quick-action-btn" onClick={() => navigate('/more')}>Expenses & More</button>
          </div>

          <h2 style={{ marginTop: 20 }}>Upcoming Tournaments</h2>
          {upcomingTournaments.length === 0 ? (
            <div className="empty-day-msg">No upcoming tournaments</div>
          ) : (
            <div className="tournament-mini-list">
              {upcomingTournaments.map((t) => (
                <div key={t.id} className="tournament-mini-item" onClick={() => navigate('/tournaments')}>
                  <div>
                    <strong>{t.name}</strong>
                    <div className="day-booking-sub">
                      {t.registered_teams} teams · {t.start_date ? t.start_date.substring(0, 10) : 'No date'}
                    </div>
                  </div>
                  <span className={`status-badge status-${(t.status || '').replace(/\s/g, '').toLowerCase()}`}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {pendingBookings.length > 0 && (
        <div className="card" style={{ marginTop: 20 }}>
          <h2>Pending Dues ({pendingBookings.length}) — ₹{totalPending.toFixed(2)} total</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Date</th><th>Team(s)</th><th>Balance</th><th>Status</th></tr>
              </thead>
              <tbody>
                {pendingBookings.slice(0, 5).map((b) => (
                  <tr key={b.id} onClick={() => navigate('/bookings')} style={{ cursor: 'pointer' }}>
                    <td>{b.date ? b.date.substring(0, 10) : ''}</td>
                    <td>{b.team_name}{b.opponent_team_name ? ` vs ${b.opponent_team_name}` : ''}</td>
                    <td><strong>₹{bookingTotalBalance(b).toFixed(2)}</strong></td>
                    <td>
                      <span className={`status-badge status-${(b.status || '').replace(/\s/g, '').toLowerCase()}`}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pendingBookings.length > 5 && (
            <div style={{ fontSize: 12, color: '#888', marginTop: 10 }}>
              +{pendingBookings.length - 5} more — view all in Bookings
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
