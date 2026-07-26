import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const PAYMENTS_URL = 'http://localhost:5001/api/payments';
const BOOKINGS_URL = 'http://localhost:5001/api/bookings';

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

function todayStr() {
  return formatDate(getISTNow());
}

function daysAgoStr(n) {
  const d = getISTNow();
  d.setDate(d.getDate() - n);
  return formatDate(d);
}

function startOfMonthStr() {
  const d = getISTNow();
  return formatDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

function bookingTotalBalance(b) {
  return (parseFloat(b.team_balance) || 0) + (parseFloat(b.opponent_balance) || 0);
}

function downloadCSV(rows, filename) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => `"${(r[h] ?? '').toString().replace(/"/g, '""')}"`).join(','))
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [activeTab, setActiveTab] = useState('history');

  const fetchData = async () => {
    const [pRes, bRes] = await Promise.all([axios.get(PAYMENTS_URL), axios.get(BOOKINGS_URL)]);
    setPayments(pRes.data);
    setBookings(bRes.data);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const dateRange = useMemo(() => {
    if (datePreset === 'today') return { from: todayStr(), to: todayStr() };
    if (datePreset === 'week') return { from: daysAgoStr(7), to: todayStr() };
    if (datePreset === 'month') return { from: startOfMonthStr(), to: todayStr() };
    if (datePreset === 'custom') return { from: customFrom, to: customTo };
    return { from: null, to: null };
  }, [datePreset, customFrom, customTo]);

  const filteredPayments = payments.filter((p) => {
    const q = search.toLowerCase();
    const matchesSearch =
      p.team_name?.toLowerCase().includes(q) ||
      p.opponent_team_name?.toLowerCase().includes(q) ||
      p.paid_by_team_name?.toLowerCase().includes(q) ||
      p.transaction_ref?.toLowerCase().includes(q) ||
      p.received_by?.toLowerCase().includes(q) ||
      p.notes?.toLowerCase().includes(q);
    const matchesMethod = !methodFilter || p.payment_method === methodFilter;
    const pDate = p.payment_date ? p.payment_date.substring(0, 10) : '';
    const matchesDate =
      (!dateRange.from || pDate >= dateRange.from) &&
      (!dateRange.to || pDate <= dateRange.to);
    return matchesSearch && matchesMethod && matchesDate;
  });

  const totalShown = filteredPayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
  const cashTotal = filteredPayments
    .filter((p) => p.payment_method === 'Cash')
    .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
  const digitalTotal = totalShown - cashTotal;

  const chartData = useMemo(() => {
    const byDate = {};
    filteredPayments.forEach((p) => {
      const d = p.payment_date ? p.payment_date.substring(0, 10) : 'Unknown';
      byDate[d] = (byDate[d] || 0) + parseFloat(p.amount || 0);
    });
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({ date, amount }));
  }, [filteredPayments]);

  const outstandingBookings = bookings.filter(
    (b) => bookingTotalBalance(b) > 0 && b.status !== 'Cancelled'
  );
  const totalOutstanding = outstandingBookings.reduce((sum, b) => sum + bookingTotalBalance(b), 0);

  const handleExport = () => {
    const rows = filteredPayments.map((p) => ({
      Date: p.payment_date ? p.payment_date.substring(0, 10) : '',
      Team: p.team_name || '',
      Opponent: p.opponent_team_name || '',
      'Paid By': p.paid_by_team_name || '',
      'Booking Date': p.booking_date ? p.booking_date.substring(0, 10) : '',
      Amount: p.amount,
      Method: p.payment_method,
      Reference: p.transaction_ref || '',
      'Received By': p.received_by || '',
      Notes: p.notes || ''
    }));
    downloadCSV(rows, `payments_${todayStr()}.csv`);
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Payments</h1>

      <div className="tab-row">
        <button
          className={activeTab === 'history' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setActiveTab('history')}
        >
          Payment History
        </button>
        <button
          className={activeTab === 'dues' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setActiveTab('dues')}
        >
          Outstanding Dues {outstandingBookings.length > 0 && `(${outstandingBookings.length})`}
        </button>
      </div>

      {activeTab === 'history' && (
        <>
          <div className="card">
            <div className="date-filter-row">
              <button className={datePreset === 'all' ? 'chip active' : 'chip'} onClick={() => setDatePreset('all')}>All Time</button>
              <button className={datePreset === 'today' ? 'chip active' : 'chip'} onClick={() => setDatePreset('today')}>Today</button>
              <button className={datePreset === 'week' ? 'chip active' : 'chip'} onClick={() => setDatePreset('week')}>Last 7 Days</button>
              <button className={datePreset === 'month' ? 'chip active' : 'chip'} onClick={() => setDatePreset('month')}>This Month</button>
              <button className={datePreset === 'custom' ? 'chip active' : 'chip'} onClick={() => setDatePreset('custom')}>Custom</button>
              {datePreset === 'custom' && (
                <>
                  <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{ maxWidth: 150 }} />
                  <span style={{ fontSize: 12 }}>to</span>
                  <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{ maxWidth: 150 }} />
                </>
              )}
            </div>

            <div className="summary-cards">
              <div className="summary-card cash">
                <div className="summary-label">Cash Collected</div>
                <div className="summary-value">₹{cashTotal.toFixed(2)}</div>
              </div>
              <div className="summary-card digital">
                <div className="summary-label">Digital (GPay/UPI/etc.)</div>
                <div className="summary-value">₹{digitalTotal.toFixed(2)}</div>
              </div>
              <div className="summary-card total">
                <div className="summary-label">Total Collected</div>
                <div className="summary-value">₹{totalShown.toFixed(2)}</div>
              </div>
              <div className="summary-card count">
                <div className="summary-label">Payments</div>
                <div className="summary-value">{filteredPayments.length}</div>
              </div>
            </div>

            {chartData.length > 1 && (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e7ec" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => `₹${v}`} />
                    <Line type="monotone" dataKey="amount" stroke="#3b5bdb" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="payments-toolbar">
              <input
                type="text"
                placeholder="Search by team, paid by, reference, received by, or notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
                <option value="">All Methods</option>
                <option value="Cash">Cash</option>
                <option value="Google Pay">Google Pay</option>
                <option value="PhonePe">PhonePe</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <button className="btn-secondary" onClick={handleExport}>Export CSV</button>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th><th>Team(s)</th><th>Paid By</th><th>Booking Date</th><th>Amount</th>
                    <th>Method</th><th>Reference</th><th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', color: '#888', padding: 20 }}>
                        No payments found
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => (
                      <tr key={p.id}>
                        <td>{p.payment_date ? p.payment_date.substring(0, 10) : ''}</td>
                        <td>{p.team_name || '—'}{p.opponent_team_name ? ` vs ${p.opponent_team_name}` : ''}</td>
                        <td><strong>{p.paid_by_team_name || '—'}</strong></td>
                        <td>{p.booking_date ? p.booking_date.substring(0, 10) : ''}</td>
                        <td>₹{p.amount}</td>
                        <td>
                          <span className={`method-badge method-${(p.payment_method || '').replace(/\s/g, '').toLowerCase()}`}>
                            {p.payment_method}
                          </span>
                        </td>
                        <td>{p.transaction_ref || '—'}</td>
                        <td>{p.notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'dues' && (
        <div className="card">
          <div className="summary-bar">
            <strong>{outstandingBookings.length}</strong> booking{outstandingBookings.length !== 1 ? 's' : ''} with dues,
            totaling <strong>₹{totalOutstanding.toFixed(2)}</strong> outstanding
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th><th>Team</th><th>Fee</th><th>Paid</th><th>Balance</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {outstandingBookings.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', color: '#888', padding: 20 }}>
                      No outstanding dues — all bookings settled
                    </td>
                  </tr>
                ) : (
                  outstandingBookings.flatMap((b) => {
                    const rows = [];
                    if (parseFloat(b.team_balance) > 0) {
                      rows.push(
                        <tr key={`${b.id}-team`}>
                          <td>{b.date ? b.date.substring(0, 10) : ''}</td>
                          <td>{b.team_name}</td>
                          <td>₹{b.team_fee}</td>
                          <td>₹{b.team_paid}</td>
                          <td><strong>₹{b.team_balance}</strong></td>
                          <td><span className={`status-badge status-${(b.status || '').replace(/\s/g, '').toLowerCase()}`}>{b.status}</span></td>
                        </tr>
                      );
                    }
                    if (b.opponent_team_id && parseFloat(b.opponent_balance) > 0) {
                      rows.push(
                        <tr key={`${b.id}-opp`}>
                          <td>{b.date ? b.date.substring(0, 10) : ''}</td>
                          <td>{b.opponent_team_name}</td>
                          <td>₹{b.opponent_fee}</td>
                          <td>₹{b.opponent_paid}</td>
                          <td><strong>₹{b.opponent_balance}</strong></td>
                          <td><span className={`status-badge status-${(b.status || '').replace(/\s/g, '').toLowerCase()}`}>{b.status}</span></td>
                        </tr>
                      );
                    }
                    return rows;
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default PaymentsPage;
