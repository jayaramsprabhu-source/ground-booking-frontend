import { useState, useEffect } from 'react';
import axios from 'axios';

const API = 'http://localhost:5001/api';

const emptyInquiryForm = {
  team_id: '', preferred_date: '',
  start_hour: '', start_min: '', start_ampm: 'AM',
  end_hour: '', end_min: '', end_ampm: 'AM',
  ball_type: 'Red', format: 'T20', team_size: '11 vs 11', notes: ''
};

const emptyConvertForm = {
  date: '', start_hour: '', start_min: '', start_ampm: 'AM',
  end_hour: '', end_min: '', end_ampm: 'AM',
  format: '', ball_type: '', team_size: '', ground: '',
  team_fee: '', opponent_fee: '', remarks: ''
};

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

function to12Hour(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function to12From24Parts(hhmm) {
  if (!hhmm) return { hour: '', min: '', ampm: 'AM' };
  const [hh, mm] = hhmm.split(':');
  const h24 = parseInt(hh, 10);
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour: String(hour12).padStart(2, '0'), min: mm, ampm: h24 >= 12 ? 'PM' : 'AM' };
}

function TimeDropdowns({ prefix, form, onChange }) {
  return (
    <div className="time-row">
      <select name={`${prefix}_hour`} value={form[`${prefix}_hour`]} onChange={onChange} required>
        <option value="">HH</option>
        {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
      <select name={`${prefix}_min`} value={form[`${prefix}_min`]} onChange={onChange} required>
        <option value="">MM</option>
        {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <select name={`${prefix}_ampm`} value={form[`${prefix}_ampm`]} onChange={onChange}>
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}

function InquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [teams, setTeams] = useState([]);
  const [form, setForm] = useState(emptyInquiryForm);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [matchTarget, setMatchTarget] = useState(null);
  const [opponentInquiryId, setOpponentInquiryId] = useState('');
  const [convertForm, setConvertForm] = useState(emptyConvertForm);
  const [convertMode, setConvertMode] = useState('solo');
  const [convertError, setConvertError] = useState(null);

  const fetchInquiries = async () => {
    const res = await axios.get(`${API}/inquiries`);
    setInquiries(res.data);
  };

  const fetchTeams = async () => {
    const res = await axios.get(`${API}/teams`);
    setTeams(res.data);
  };

  useEffect(() => {
    fetchInquiries();
    fetchTeams();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const start_time = to24Hour(form.start_hour, form.start_min, form.start_ampm);
    const end_time = to24Hour(form.end_hour, form.end_min, form.end_ampm);
    const payload = {
      team_id: form.team_id,
      preferred_date: form.preferred_date,
      start_time, end_time,
      ball_type: form.ball_type,
      format: form.format,
      team_size: form.team_size,
      notes: form.notes
    };
    if (editingId) {
      await axios.put(`${API}/inquiries/${editingId}`, payload);
    } else {
      await axios.post(`${API}/inquiries`, payload);
    }
    setForm(emptyInquiryForm);
    setEditingId(null);
    fetchInquiries();
  };

  const handleEdit = (inq) => {
    const s = to12From24Parts(inq.start_time?.substring(0, 5));
    const e = to12From24Parts(inq.end_time?.substring(0, 5));
    setForm({
      team_id: inq.team_id || '',
      preferred_date: inq.preferred_date ? inq.preferred_date.substring(0, 10) : '',
      start_hour: s.hour, start_min: s.min, start_ampm: s.ampm,
      end_hour: e.hour, end_min: e.min, end_ampm: e.ampm,
      ball_type: inq.ball_type || 'Red',
      format: inq.format || 'T20',
      team_size: inq.team_size || '11 vs 11',
      notes: inq.notes || ''
    });
    setEditingId(inq.id);
  };

  const handleClearOrCancel = () => {
    setForm(emptyInquiryForm);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await axios.delete(`${API}/inquiries/${deleteTarget.id}`);
    setDeleteTarget(null);
    fetchInquiries();
  };

  // --- Convert (Match or Solo) ---

  const openConvert = (inquiry, mode) => {
    setMatchTarget(inquiry);
    setConvertMode(mode);
    setOpponentInquiryId('');
    const s = to12From24Parts(inquiry.start_time?.substring(0, 5));
    const e = to12From24Parts(inquiry.end_time?.substring(0, 5));
    setConvertForm({
      date: inquiry.preferred_date ? inquiry.preferred_date.substring(0, 10) : '',
      start_hour: s.hour, start_min: s.min, start_ampm: s.ampm,
      end_hour: e.hour, end_min: e.min, end_ampm: e.ampm,
      format: inquiry.format || 'T20',
      ball_type: inquiry.ball_type || 'Red',
      team_size: inquiry.team_size || '11 vs 11',
      ground: 'Ground 1',
      team_fee: '',
      opponent_fee: '',
      remarks: ''
    });
    setConvertError(null);
  };

  const handleConvertChange = (e) => setConvertForm({ ...convertForm, [e.target.name]: e.target.value });

  const opponentCandidates = inquiries.filter(
    (i) => i.status === 'Open' && i.id !== matchTarget?.id
  );

  const selectedOpponent = opponentCandidates.find((o) => String(o.id) === String(opponentInquiryId));

  const submitConvert = async () => {
    if (!matchTarget) return;
    const start_time = to24Hour(convertForm.start_hour, convertForm.start_min, convertForm.start_ampm);
    const end_time = to24Hour(convertForm.end_hour, convertForm.end_min, convertForm.end_ampm);
    if (!start_time || !end_time) {
      setConvertError('Please select complete start and end time.');
      return;
    }
    if (convertMode === 'match' && !opponentInquiryId) {
      setConvertError('Please select an opponent team.');
      return;
    }
    try {
      await axios.post(`${API}/inquiries/${matchTarget.id}/convert`, {
        opponent_inquiry_id: convertMode === 'match' ? opponentInquiryId : null,
        date: convertForm.date,
        start_time, end_time,
        format: convertForm.format,
        ball_type: convertForm.ball_type,
        team_size: convertForm.team_size,
        ground: convertForm.ground,
        team_fee: convertForm.team_fee,
        opponent_fee: convertMode === 'match' ? convertForm.opponent_fee : 0,
        remarks: convertForm.remarks
      });
      setMatchTarget(null);
      fetchInquiries();
    } catch (err) {
      setConvertError(err.response?.data?.error || 'Failed to create booking.');
    }
  };

  const openInquiries = inquiries.filter((i) => i.status === 'Open');

  return (
    <div className="page-container">
      <h1 className="page-title">Inquiries</h1>

      <div className="layout-row">
        <div className="card form-card">
          <h2>{editingId ? 'Edit Inquiry' : 'Log New Inquiry'}</h2>
          <form onSubmit={handleSubmit} className="form-stack">
            <div>
              <label>Team *</label>
              <select name="team_id" value={form.team_id} onChange={handleChange} required>
                <option value="">-- Select team --</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label>Preferred Date *</label>
              <input type="date" name="preferred_date" value={form.preferred_date} onChange={handleChange} required />
            </div>
            <div>
              <label>Preferred Start Time *</label>
              <TimeDropdowns prefix="start" form={form} onChange={handleChange} />
            </div>
            <div>
              <label>Preferred End Time *</label>
              <TimeDropdowns prefix="end" form={form} onChange={handleChange} />
            </div>
            <div>
              <label>Ball Type</label>
              <select name="ball_type" value={form.ball_type} onChange={handleChange}>
                <option value="Red">Red</option>
                <option value="White">White</option>
              </select>
            </div>
            <div>
              <label>Format</label>
              <select name="format" value={form.format} onChange={handleChange}>
                {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label>Team Size</label>
              <select name="team_size" value={form.team_size} onChange={handleChange}>
                {TEAM_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label>Notes</label>
              <textarea name="notes" value={form.notes} onChange={handleChange} />
            </div>
            <div className="button-row">
              <button type="submit" className="btn-primary">{editingId ? 'Update' : 'Log Inquiry'}</button>
              <button type="button" className="btn-secondary" onClick={handleClearOrCancel}>
                {editingId ? 'Cancel' : 'Clear'}
              </button>
            </div>
          </form>
        </div>

        <div className="card list-card">
          <h2>Open Inquiries ({openInquiries.length})</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th><th>Time</th><th>Team</th><th>Ball</th><th>Format</th><th>Size</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {openInquiries.length === 0 ? (
                  <tr><td colSpan="7" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No open inquiries</td></tr>
                ) : (
                  openInquiries.map((inq) => (
                    <tr key={inq.id}>
                      <td>{inq.preferred_date ? inq.preferred_date.substring(0, 10) : ''}</td>
                      <td>{to12Hour(inq.start_time?.substring(0,5))} - {to12Hour(inq.end_time?.substring(0,5))}</td>
                      <td>{inq.team_name}</td>
                      <td>{inq.ball_type}</td>
                      <td>{inq.format}</td>
                      <td>{inq.team_size}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-payment" onClick={() => openConvert(inq, 'match')}>Match</button>
                          <button className="btn-override" onClick={() => openConvert(inq, 'solo')}>Solo Book</button>
                          <button className="btn-edit" onClick={() => handleEdit(inq)}>Edit</button>
                          <button className="btn-delete" onClick={() => setDeleteTarget(inq)}>Remove</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Remove inquiry?</h3>
            <p>Remove <strong>{deleteTarget.team_name}</strong>'s request for {deleteTarget.preferred_date ? deleteTarget.preferred_date.substring(0, 10) : ''}?</p>
            <div className="modal-buttons">
              <button className="btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn-delete-confirm" onClick={confirmDelete}>Remove</button>
            </div>
          </div>
        </div>
      )}

      {matchTarget && (
        <div className="modal-overlay">
          <div className="modal-box payment-modal">
            <h3>{convertMode === 'match' ? 'Match Teams' : 'Solo Booking'}</h3>
            <p>
              <strong>{matchTarget.team_name}</strong> originally wanted{' '}
              {to12Hour(matchTarget.start_time?.substring(0,5))} - {to12Hour(matchTarget.end_time?.substring(0,5))},{' '}
              {matchTarget.ball_type} Ball, {matchTarget.format}, {matchTarget.team_size}
            </p>

            {convertMode === 'match' && (
              <div style={{ marginBottom: 12 }}>
                <label>Opponent Team *</label>
                <select value={opponentInquiryId} onChange={(e) => setOpponentInquiryId(e.target.value)}>
                  <option value="">-- Select opponent --</option>
                  {opponentCandidates.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.team_name} (wants {to12Hour(o.start_time?.substring(0,5))}-{to12Hour(o.end_time?.substring(0,5))}, {o.ball_type}, {o.format}, {o.team_size})
                    </option>
                  ))}
                </select>
                {selectedOpponent && (
                  <div className="info-box" style={{ marginTop: 8 }}>
                    Opponent originally wanted: {to12Hour(selectedOpponent.start_time?.substring(0,5))} - {to12Hour(selectedOpponent.end_time?.substring(0,5))}, {selectedOpponent.ball_type} Ball, {selectedOpponent.format}, {selectedOpponent.team_size}
                  </div>
                )}
              </div>
            )}

            {convertError && <div className="warning-box">⚠️ {convertError}</div>}

            <div className="info-box">
              Enter the <strong>final agreed details</strong> below — this can be different from either team's original request.
            </div>

            <div className="form-stack">
              <div>
                <label>Agreed Date *</label>
                <input type="date" name="date" value={convertForm.date} onChange={handleConvertChange} required />
              </div>
              <div>
                <label>Agreed Start Time *</label>
                <TimeDropdowns prefix="start" form={convertForm} onChange={handleConvertChange} />
              </div>
              <div>
                <label>Agreed End Time *</label>
                <TimeDropdowns prefix="end" form={convertForm} onChange={handleConvertChange} />
              </div>
              <div>
                <label>Format</label>
                <select name="format" value={convertForm.format} onChange={handleConvertChange}>
                  {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label>Ball Type</label>
                <select name="ball_type" value={convertForm.ball_type} onChange={handleConvertChange}>
                  <option value="Red">Red</option>
                  <option value="White">White</option>
                </select>
              </div>
              <div>
                <label>Team Size</label>
                <select name="team_size" value={convertForm.team_size} onChange={handleConvertChange}>
                  {TEAM_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label>Ground</label>
                <input name="ground" value={convertForm.ground} onChange={handleConvertChange} />
              </div>
              <div>
                <label>{matchTarget.team_name}'s Fee (₹)</label>
                <input type="number" name="team_fee" value={convertForm.team_fee} onChange={handleConvertChange} />
              </div>
              {convertMode === 'match' && (
                <div>
                  <label>{selectedOpponent ? `${selectedOpponent.team_name}'s Fee (₹)` : "Opponent's Fee (₹)"}</label>
                  <input type="number" name="opponent_fee" value={convertForm.opponent_fee} onChange={handleConvertChange} />
                </div>
              )}
              <div>
                <label>Remarks</label>
                <textarea name="remarks" value={convertForm.remarks} onChange={handleConvertChange} />
              </div>
            </div>

            <div className="modal-buttons" style={{ marginTop: 14 }}>
              <button className="btn-secondary" onClick={() => setMatchTarget(null)}>Cancel</button>
              <button className="btn-primary" onClick={submitConvert}>Create Booking</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InquiriesPage;
