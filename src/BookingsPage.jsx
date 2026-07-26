import { useState, useEffect } from 'react';
import axios from 'axios';

const BOOKINGS_URL = 'http://localhost:5001/api/bookings';
const TEAMS_URL = 'http://localhost:5001/api/teams';
const PAYMENTS_URL = 'http://localhost:5001/api/payments';

const emptyForm = {
  team_id: '', opponent_team_id: '', date: '',
  start_hour: '', start_min: '', start_ampm: 'AM',
  end_hour: '', end_min: '', end_ampm: 'AM',
  format: 'T20', ball_type: 'Red', team_size: '11 vs 11',
  ground: 'Ground 1', team_fee: '', opponent_fee: '', remarks: ''
};

const emptyPayment = { amount: '', payment_method: 'Cash', transaction_ref: '', notes: '', paid_by_team_id: '' };

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];
const FORMATS = ['T20', 'T25', 'T30', 'Hundred'];
const TEAM_SIZES = ['11 vs 11', '9 vs 9', '8 vs 8', '6 vs 6'];

function to24Hour(hour, min, ampm) {
  if (!hour || !min || !ampm) return null;
  let h = parseInt(hour, 10);
  if (ampm === 'AM' && h === 12) h = 0;
  if (ampm === 'PM' && h !== 12) h += 12;
  return `${String(h).padStart(2, '0')}:${min}`;
}

function toMinutes(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function to12Hour(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function paymentStatus(fee, paid) {
  const f = parseFloat(fee) || 0;
  const p = parseFloat(paid) || 0;
  if (f <= 0) return 'N/A';
  if (p <= 0) return 'Unpaid';
  if (p < f) return 'Partially Paid';
  return 'Settled';
}

function statusClass(s) {
  const map = {
    'Unpaid': 'status-cancelled',
    'Partially Paid': 'status-advancepaid',
    'Settled': 'status-paid',
    'N/A': 'status-available'
  };
  return map[s] || 'status-available';
}

function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [teams, setTeams] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overrideNote, setOverrideNote] = useState('');
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState(emptyPayment);
  const [paymentError, setPaymentError] = useState(null);
  const [conflictWarning, setConflictWarning] = useState(null);
  const [submitError, setSubmitError] = useState(null);

  const fetchBookings = async () => {
    const res = await axios.get(BOOKINGS_URL);
    setBookings(res.data);
  };

  const fetchTeams = async () => {
    const res = await axios.get(TEAMS_URL);
    setTeams(res.data);
  };

  useEffect(() => {
    fetchBookings();
    fetchTeams();
  }, []);

  const start_time = to24Hour(form.start_hour, form.start_min, form.start_ampm);
  const end_time = to24Hour(form.end_hour, form.end_min, form.end_ampm);

  useEffect(() => {
    if (!form.date || !start_time || !end_time) {
      setConflictWarning(null);
      return;
    }
    const newStart = toMinutes(start_time);
    const newEnd = toMinutes(end_time);

    if (newEnd <= newStart) {
      setConflictWarning({ invalidRange: true });
      return;
    }

    const clash = bookings.find((b) => {
      if (!b.date || b.date.substring(0, 10) !== form.date) return false;
      if (b.status === 'Cancelled') return false;
      if (b.id === editingId) return false;
      const exStart = toMinutes(b.start_time?.substring(0, 5));
      const exEnd = toMinutes(b.end_time?.substring(0, 5));
      if (exStart === null || exEnd === null) return false;
      return exStart < newEnd && exEnd > newStart;
    });

    setConflictWarning(clash || null);
  }, [form.date, start_time, end_time, bookings, editingId]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setSubmitError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (conflictWarning) return;
    if (!start_time || !end_time) {
      setSubmitError('Please select complete start and end time.');
      return;
    }
    const payload = {
      team_id: form.team_id,
      opponent_team_id: form.opponent_team_id || null,
      date: form.date,
      start_time,
      end_time,
      format: form.format,
      ball_type: form.ball_type,
      team_size: form.team_size,
      ground: form.ground,
      team_fee: form.team_fee,
      opponent_fee: form.opponent_team_id ? form.opponent_fee : 0,
      remarks: form.remarks
    };
    try {
      if (editingId) {
        await axios.put(`${BOOKINGS_URL}/${editingId}`, payload);
      } else {
        await axios.post(BOOKINGS_URL, payload);
      }
      setForm(emptyForm);
      setEditingId(null);
      setSubmitError(null);
      fetchBookings();
    } catch (err) {
      if (err.response?.status === 409) {
        const existing = err.response.data.existing;
        setSubmitError(
          `Overlaps with ${existing.team_name || 'another team'}'s booking (${to12Hour(existing.start_time?.substring(0,5))} - ${to12Hour(existing.end_time?.substring(0,5))}, status: ${existing.status}).`
        );
      } else {
        setSubmitError('Something went wrong. Please try again.');
      }
    }
  };

  const handleEdit = (booking) => {
    const sh = booking.start_time?.substring(0, 5);
    const eh = booking.end_time?.substring(0, 5);
    const [sHH, sMM] = sh ? sh.split(':') : ['', ''];
    const [eHH, eMM] = eh ? eh.split(':') : ['', ''];
    const sHour24 = parseInt(sHH, 10);
    const eHour24 = parseInt(eHH, 10);

    setForm({
      team_id: booking.team_id || '',
      opponent_team_id: booking.opponent_team_id || '',
      date: booking.date ? booking.date.substring(0, 10) : '',
      start_hour: sHH ? String(sHour24 % 12 === 0 ? 12 : sHour24 % 12).padStart(2, '0') : '',
      start_min: sMM || '',
      start_ampm: sHour24 >= 12 ? 'PM' : 'AM',
      end_hour: eHH ? String(eHour24 % 12 === 0 ? 12 : eHour24 % 12).padStart(2, '0') : '',
      end_min: eMM || '',
      end_ampm: eHour24 >= 12 ? 'PM' : 'AM',
      format: booking.format || 'T20',
      ball_type: booking.ball_type || 'Red',
      team_size: booking.team_size || '11 vs 11',
      ground: booking.ground || '',
      team_fee: booking.team_fee || '',
      opponent_fee: booking.opponent_fee || '',
      remarks: booking.remarks || ''
    });
    setEditingId(booking.id);
    setSubmitError(null);
  };

  const handleCancelOrClear = () => {
    setForm(emptyForm);
    setEditingId(null);
    setSubmitError(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await axios.delete(`${BOOKINGS_URL}/${deleteTarget.id}`);
    if (editingId === deleteTarget.id) handleCancelOrClear();
    setDeleteTarget(null);
    fetchBookings();
  };

  const confirmCancelBooking = async () => {
    if (!cancelTarget) return;
    await axios.put(`${BOOKINGS_URL}/${cancelTarget.id}/cancel`);
    setCancelTarget(null);
    fetchBookings();
  };

  const submitOverride = async () => {
    if (!overrideNote.trim() || !overrideTarget) return;
    try {
      await axios.put(`${BOOKINGS_URL}/${overrideTarget.id}/override`, {
        note: overrideNote,
        by: 'Admin'
      });
      setOverrideTarget(null);
      setOverrideNote('');
      fetchBookings();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to override booking');
    }
  };

  const openPaymentModal = (booking, forTeam) => {
    setPaymentTarget({ ...booking, _forTeam: forTeam });
    const amount = forTeam === 'main' ? booking.team_balance : booking.opponent_balance;
    setPaymentForm({
      ...emptyPayment,
      amount,
      paid_by_team_id: forTeam === 'main' ? booking.team_id : booking.opponent_team_id
    });
    setPaymentError(null);
  };

  const handlePaymentChange = (e) => {
    setPaymentForm({ ...paymentForm, [e.target.name]: e.target.value });
    setPaymentError(null);
  };

  const submitPayment = async () => {
    if (!paymentTarget) return;
    const amt = parseFloat(paymentForm.amount);
    if (!amt || amt <= 0) {
      setPaymentError('Enter a valid amount greater than 0.');
      return;
    }
    const relevantBalance = paymentTarget._forTeam === 'main' ? paymentTarget.team_balance : paymentTarget.opponent_balance;
    if (amt > parseFloat(relevantBalance)) {
      setPaymentError(`Amount cannot exceed the remaining balance of ₹${relevantBalance}.`);
      return;
    }
    try {
      await axios.post(PAYMENTS_URL, {
        booking_id: paymentTarget.id,
        amount: amt,
        payment_method: paymentForm.payment_method,
        transaction_ref: paymentForm.transaction_ref,
        received_by: 'Admin',
        notes: paymentForm.notes,
        paid_by_team_id: paymentForm.paid_by_team_id
      });
      setPaymentTarget(null);
      setPaymentForm(emptyPayment);
      fetchBookings();
    } catch (err) {
      setPaymentError(err.response?.data?.error || 'Failed to record payment. Please try again.');
    }
  };

  const filteredBookings = bookings.filter((b) => {
    const q = search.toLowerCase();
    return (
      b.team_name?.toLowerCase().includes(q) ||
      b.opponent_team_name?.toLowerCase().includes(q) ||
      b.ground?.toLowerCase().includes(q) ||
      b.format?.toLowerCase().includes(q) ||
      b.status?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-container">
      <h1 className="page-title">Bookings</h1>

      <div className="layout-row">
        <div className="card form-card">
          <h2>{editingId ? 'Edit Booking' : 'New Booking'}</h2>

          {conflictWarning?.invalidRange && (
            <div className="warning-box">⚠️ End time must be after start time.</div>
          )}
          {conflictWarning && !conflictWarning.invalidRange && (
            <div className="warning-box">
              ⚠️ Already booked by <strong>{conflictWarning.team_name}</strong>
              {' '}({to12Hour(conflictWarning.start_time?.substring(0,5))} - {to12Hour(conflictWarning.end_time?.substring(0,5))}, status: {conflictWarning.status}).
              Choose a different time.
            </div>
          )}
          {submitError && (
            <div className="warning-box">⚠️ {submitError}</div>
          )}
          {!editingId && (
            <div className="info-box">
              New bookings start as <strong>Awaiting Confirmation</strong>. They become <strong>Confirmed</strong> once a payment is recorded, or an admin overrides.
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <div>
              <label>Team *</label>
              <select name="team_id" value={form.team_id} onChange={handleChange} required>
                <option value="">-- Choose team --</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Opponent Team (optional)</label>
              <select name="opponent_team_id" value={form.opponent_team_id} onChange={handleChange}>
                <option value="">-- Solo booking, no opponent --</option>
                {teams.filter((t) => String(t.id) !== String(form.team_id)).map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Date *</label>
              <input type="date" name="date" value={form.date} onChange={handleChange} required />
            </div>

            <div>
              <label>Start Time *</label>
              <div className="time-row">
                <select name="start_hour" value={form.start_hour} onChange={handleChange} required>
                  <option value="">HH</option>
                  {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
                <select name="start_min" value={form.start_min} onChange={handleChange} required>
                  <option value="">MM</option>
                  {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <select name="start_ampm" value={form.start_ampm} onChange={handleChange}>
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>

            <div>
              <label>End Time *</label>
              <div className="time-row">
                <select name="end_hour" value={form.end_hour} onChange={handleChange} required>
                  <option value="">HH</option>
                  {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
                <select name="end_min" value={form.end_min} onChange={handleChange} required>
                  <option value="">MM</option>
                  {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <select name="end_ampm" value={form.end_ampm} onChange={handleChange}>
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>

            <div>
              <label>Format</label>
              <select name="format" value={form.format} onChange={handleChange}>
                {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label>Ball Type</label>
              <select name="ball_type" value={form.ball_type} onChange={handleChange}>
                <option value="Red">Red</option>
                <option value="White">White</option>
              </select>
            </div>
            <div>
              <label>Team Size</label>
              <select name="team_size" value={form.team_size} onChange={handleChange}>
                {TEAM_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label>Ground</label>
              <input name="ground" placeholder="e.g. Ground 1" value={form.ground} onChange={handleChange} />
            </div>
            <div>
              <label>{form.opponent_team_id ? "Team's Fee (₹)" : 'Total Fee (₹)'}</label>
              <input type="number" name="team_fee" value={form.team_fee} onChange={handleChange} />
            </div>
            {form.opponent_team_id && (
              <div>
                <label>Opponent's Fee (₹)</label>
                <input type="number" name="opponent_fee" value={form.opponent_fee} onChange={handleChange} />
              </div>
            )}
            <div>
              <label>Remarks</label>
              <textarea name="remarks" value={form.remarks} onChange={handleChange} />
            </div>
            <div className="button-row">
              <button type="submit" className="btn-primary" disabled={!!conflictWarning}>
                {editingId ? 'Update Booking' : 'Submit Request'}
              </button>
              <button type="button" className="btn-secondary" onClick={handleCancelOrClear}>
                {editingId ? 'Cancel' : 'Clear'}
              </button>
            </div>
          </form>
        </div>

        <div className="card list-card">
          <h2>All Bookings</h2>
          <input
            type="text"
            placeholder="Search by team, opponent, ground, format, or status..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ marginBottom: 14 }}
          />
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th><th>Time</th><th>Team(s)</th><th>Format</th>
                  <th>Team Fee/Status</th><th>Opponent Fee/Status</th>
                  <th>Overall Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', color: '#888', padding: 20 }}>
                      No bookings found
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((b) => {
                    const teamPayStatus = paymentStatus(b.team_fee, b.team_paid);
                    const oppPayStatus = b.opponent_team_id ? paymentStatus(b.opponent_fee, b.opponent_paid) : null;
                    return (
                      <tr key={b.id}>
                        <td>{b.date ? b.date.substring(0, 10) : ''}</td>
                        <td>{to12Hour(b.start_time?.substring(0,5))} - {to12Hour(b.end_time?.substring(0,5))}</td>
                        <td>{b.team_name}{b.opponent_team_name ? ` vs ${b.opponent_team_name}` : ''}</td>
                        <td>{b.format} · {b.ball_type} · {b.team_size}</td>
                        <td>
                          ₹{b.team_paid}/₹{b.team_fee}
                          <div><span className={`status-badge ${statusClass(teamPayStatus)}`}>{teamPayStatus}</span></div>
                        </td>
                        <td>
                          {b.opponent_team_id ? (
                            <>
                              ₹{b.opponent_paid}/₹{b.opponent_fee}
                              <div><span className={`status-badge ${statusClass(oppPayStatus)}`}>{oppPayStatus}</span></div>
                            </>
                          ) : '—'}
                        </td>
                        <td>
                          <span className={`status-badge status-${(b.status || '').replace(/\s/g, '').toLowerCase()}`}>
                            {b.status}
                          </span>
                          {b.is_overridden && <div className="override-tag">Override: {b.override_note}</div>}
                        </td>
                        <td>
                          <div className="action-buttons">
                            <button className="btn-edit" onClick={() => handleEdit(b)}>Edit</button>
                            {parseFloat(b.team_balance) > 0 && b.status !== 'Cancelled' && (
                              <button className="btn-payment" onClick={() => openPaymentModal(b, 'main')}>
                                Pay ({b.team_name})
                              </button>
                            )}
                            {b.opponent_team_id && parseFloat(b.opponent_balance) > 0 && b.status !== 'Cancelled' && (
                              <button className="btn-payment" onClick={() => openPaymentModal(b, 'opponent')}>
                                Pay ({b.opponent_team_name})
                              </button>
                            )}
                            {b.status === 'Awaiting Confirmation' && (
                              <button className="btn-override" onClick={() => setOverrideTarget(b)}>Confirm</button>
                            )}
                            {b.status !== 'Cancelled' && b.status !== 'Fully Settled' && (
                              <button className="btn-cancel" onClick={() => setCancelTarget(b)}>Cancel</button>
                            )}
                            <button className="btn-delete" onClick={() => setDeleteTarget(b)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Delete booking?</h3>
            <p>
              Are you sure you want to permanently delete the booking for <strong>{deleteTarget.team_name}</strong> on{' '}
              <strong>{deleteTarget.date ? deleteTarget.date.substring(0, 10) : ''}</strong>?
              This cannot be undone.
            </p>
            <div className="modal-buttons">
              <button className="btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn-delete-confirm" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Cancel booking?</h3>
            <p>
              This will mark the booking for <strong>{cancelTarget.team_name}</strong> on{' '}
              <strong>{cancelTarget.date ? cancelTarget.date.substring(0, 10) : ''}</strong> as Cancelled and free up the slot.
            </p>
            <div className="modal-buttons">
              <button className="btn-secondary" onClick={() => setCancelTarget(null)}>Back</button>
              <button className="btn-delete-confirm" onClick={confirmCancelBooking}>Yes, Cancel Booking</button>
            </div>
          </div>
        </div>
      )}

      {overrideTarget && (
        <div className="modal-overlay">
          <div className="modal-box override-modal">
            <h3>Confirm without payment</h3>
            <p>
              Confirming <strong>{overrideTarget.team_name}</strong>'s booking on{' '}
              <strong>{overrideTarget.date ? overrideTarget.date.substring(0, 10) : ''}</strong> without any payment received yet.
              Please add a reason (e.g. "Regular team, pays at ground").
            </p>
            <textarea
              placeholder="Reason for override..."
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
            />
            <div className="modal-buttons" style={{ marginTop: 12 }}>
              <button className="btn-secondary" onClick={() => { setOverrideTarget(null); setOverrideNote(''); }}>
                Cancel
              </button>
              <button className="btn-primary" disabled={!overrideNote.trim()} onClick={submitOverride}>
                Confirm Booking
              </button>
            </div>
          </div>
        </div>
      )}

      {paymentTarget && (
        <div className="modal-overlay">
          <div className="modal-box payment-modal">
            <h3>Record Payment — {paymentTarget._forTeam === 'main' ? paymentTarget.team_name : paymentTarget.opponent_team_name}</h3>
            <p>
              {paymentTarget.team_name}{paymentTarget.opponent_team_name ? ` vs ${paymentTarget.opponent_team_name}` : ''} — {paymentTarget.date ? paymentTarget.date.substring(0, 10) : ''}
              <br />
              {paymentTarget._forTeam === 'main' ? (
                <>Fee: ₹{paymentTarget.team_fee} &nbsp;|&nbsp; Paid: ₹{paymentTarget.team_paid} &nbsp;|&nbsp; <strong>Balance: ₹{paymentTarget.team_balance}</strong></>
              ) : (
                <>Fee: ₹{paymentTarget.opponent_fee} &nbsp;|&nbsp; Paid: ₹{paymentTarget.opponent_paid} &nbsp;|&nbsp; <strong>Balance: ₹{paymentTarget.opponent_balance}</strong></>
              )}
            </p>

            {paymentError && <div className="warning-box">⚠️ {paymentError}</div>}

            <div className="form-stack">
              <div>
                <label>Amount (₹) *</label>
                <input
                  type="number"
                  name="amount"
                  value={paymentForm.amount}
                  onChange={handlePaymentChange}
                />
              </div>
              <div>
                <label>Payment Method *</label>
                <select name="payment_method" value={paymentForm.payment_method} onChange={handlePaymentChange}>
                  <option value="Cash">Cash</option>
                  <option value="Google Pay">Google Pay</option>
                  <option value="PhonePe">PhonePe</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label>Transaction Reference (optional)</label>
                <input
                  name="transaction_ref"
                  placeholder="e.g. UPI ref number"
                  value={paymentForm.transaction_ref}
                  onChange={handlePaymentChange}
                />
              </div>
              <div>
                <label>Notes</label>
                <textarea name="notes" value={paymentForm.notes} onChange={handlePaymentChange} />
              </div>
            </div>

            <div className="modal-buttons" style={{ marginTop: 14 }}>
              <button className="btn-secondary" onClick={() => setPaymentTarget(null)}>Cancel</button>
              <button className="btn-primary" onClick={submitPayment}>Save Payment</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BookingsPage;
