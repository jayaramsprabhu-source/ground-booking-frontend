import { useState, useEffect } from 'react';
import axios from 'axios';
import Papa from 'papaparse';

const API = 'http://localhost:5001/api';

const emptyTournamentForm = { name: '', total_teams: '', start_date: '', status: 'Upcoming', prize_money: '' };
const emptyFixtureForm = {
  team_a_id: '', team_b_id: '', match_date: '',
  start_hour: '', start_min: '', start_ampm: 'AM',
  end_hour: '', end_min: '', end_ampm: 'AM',
  stage: 'League'
};
const STAGES = ['League', 'Quarter Final', 'Semi Final', 'Final'];
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];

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

function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function TournamentsPage() {
  const [tournaments, setTournaments] = useState([]);
  const [tForm, setTForm] = useState(emptyTournamentForm);
  const [editingTId, setEditingTId] = useState(null);
  const [deleteTournamentTarget, setDeleteTournamentTarget] = useState(null);

  const [selectedTournament, setSelectedTournament] = useState(null);
  const [activeTab, setActiveTab] = useState('teams');

  const [allTeams, setAllTeams] = useState([]);
  const [registeredTeams, setRegisteredTeams] = useState([]);
  const [addTeamId, setAddTeamId] = useState('');

  const [allBookings, setAllBookings] = useState([]);
  const [fixtures, setFixtures] = useState([]);
  const [fixtureForm, setFixtureForm] = useState(emptyFixtureForm);
  const [editingFixtureId, setEditingFixtureId] = useState(null);
  const [deleteFixtureTarget, setDeleteFixtureTarget] = useState(null);
  const [resultTarget, setResultTarget] = useState(null);
  const [resultForm, setResultForm] = useState({ outcome: 'Not Played', winner_team_id: '', result: '' });
  const [importMessage, setImportMessage] = useState(null);
  const [fixtureConflict, setFixtureConflict] = useState(null);
  const [fixtureSubmitError, setFixtureSubmitError] = useState(null);

  const [standings, setStandings] = useState([]);

  const fetchTournaments = async () => {
    const res = await axios.get(`${API}/tournaments`);
    setTournaments(res.data);
  };

  const fetchAllTeams = async () => {
    const res = await axios.get(`${API}/teams`);
    setAllTeams(res.data);
  };

  const fetchAllBookings = async () => {
    const res = await axios.get(`${API}/bookings`);
    setAllBookings(res.data);
  };

  useEffect(() => {
    fetchTournaments();
    fetchAllTeams();
    fetchAllBookings();
  }, []);

  const fetchRegisteredTeams = async (tournamentId) => {
    const res = await axios.get(`${API}/tournaments/${tournamentId}/teams`);
    setRegisteredTeams(res.data);
  };

  const fetchFixtures = async (tournamentId) => {
    const res = await axios.get(`${API}/tournaments/${tournamentId}/matches`);
    setFixtures(res.data);
  };

  const fetchStandings = async (tournamentId) => {
    const res = await axios.get(`${API}/tournaments/${tournamentId}/standings`);
    setStandings(res.data);
  };

  const selectTournament = (t) => {
    setSelectedTournament(t);
    setActiveTab('teams');
    fetchRegisteredTeams(t.id);
    fetchFixtures(t.id);
    fetchStandings(t.id);
    setImportMessage(null);
  };

  const refreshTournamentData = () => {
    if (!selectedTournament) return;
    fetchRegisteredTeams(selectedTournament.id);
    fetchFixtures(selectedTournament.id);
    fetchStandings(selectedTournament.id);
    fetchTournaments();
    fetchAllBookings();
  };

  // --- Tournament CRUD ---

  const handleTFormChange = (e) => setTForm({ ...tForm, [e.target.name]: e.target.value });

  const handleTSubmit = async (e) => {
    e.preventDefault();
    if (editingTId) {
      await axios.put(`${API}/tournaments/${editingTId}`, tForm);
    } else {
      await axios.post(`${API}/tournaments`, tForm);
    }
    setTForm(emptyTournamentForm);
    setEditingTId(null);
    fetchTournaments();
  };

  const handleTEdit = (t) => {
    setTForm({
      name: t.name || '',
      total_teams: t.total_teams || '',
      start_date: t.start_date ? t.start_date.substring(0, 10) : '',
      status: t.status || 'Upcoming',
      prize_money: t.prize_money || ''
    });
    setEditingTId(t.id);
  };

  const handleTClearOrCancel = () => {
    setTForm(emptyTournamentForm);
    setEditingTId(null);
  };

  const confirmDeleteTournament = async () => {
    if (!deleteTournamentTarget) return;
    await axios.delete(`${API}/tournaments/${deleteTournamentTarget.id}`);
    if (selectedTournament?.id === deleteTournamentTarget.id) setSelectedTournament(null);
    setDeleteTournamentTarget(null);
    fetchTournaments();
  };

  // --- Team registration ---

  const availableTeamsToAdd = allTeams.filter(
    (t) => !registeredTeams.some((rt) => rt.id === t.id)
  );

  const handleAddTeam = async () => {
    if (!addTeamId || !selectedTournament) return;
    try {
      await axios.post(`${API}/tournaments/${selectedTournament.id}/teams`, { team_id: addTeamId });
      setAddTeamId('');
      refreshTournamentData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to register team');
    }
  };

  const handleRemoveTeam = async (teamId) => {
    if (!selectedTournament) return;
    await axios.delete(`${API}/tournaments/${selectedTournament.id}/teams/${teamId}`);
    refreshTournamentData();
  };

  // --- Fixtures ---

  const fixtureStart = to24Hour(fixtureForm.start_hour, fixtureForm.start_min, fixtureForm.start_ampm);
  const fixtureEnd = to24Hour(fixtureForm.end_hour, fixtureForm.end_min, fixtureForm.end_ampm);

  useEffect(() => {
    if (!fixtureForm.match_date || !fixtureStart || !fixtureEnd) {
      setFixtureConflict(null);
      return;
    }
    const newStart = toMinutes(fixtureStart);
    const newEnd = toMinutes(fixtureEnd);
    if (newEnd <= newStart) {
      setFixtureConflict({ invalidRange: true });
      return;
    }

    const bookingClash = allBookings.find((b) => {
      if (!b.date || b.date.substring(0, 10) !== fixtureForm.match_date) return false;
      if (b.status === 'Cancelled') return false;
      const exStart = toMinutes(b.start_time?.substring(0, 5));
      const exEnd = toMinutes(b.end_time?.substring(0, 5));
      if (exStart === null || exEnd === null) return false;
      return exStart < newEnd && exEnd > newStart;
    });
    if (bookingClash) {
      setFixtureConflict({ type: 'booking', team_name: bookingClash.team_name, start_time: bookingClash.start_time, end_time: bookingClash.end_time, status: bookingClash.status });
      return;
    }

    const fixtureClash = fixtures.find((f) => {
      if (f.id === editingFixtureId) return false;
      if (!f.match_date || f.match_date.substring(0, 10) !== fixtureForm.match_date) return false;
      const exStart = toMinutes(f.start_time?.substring(0, 5));
      const exEnd = toMinutes(f.end_time?.substring(0, 5));
      if (exStart === null || exEnd === null) return false;
      return exStart < newEnd && exEnd > newStart;
    });
    if (fixtureClash) {
      setFixtureConflict({ type: 'fixture', team_a_name: fixtureClash.team_a_name, team_b_name: fixtureClash.team_b_name, start_time: fixtureClash.start_time, end_time: fixtureClash.end_time });
      return;
    }

    setFixtureConflict(null);
  }, [fixtureForm.match_date, fixtureStart, fixtureEnd, allBookings, fixtures, editingFixtureId]);

  const handleFixtureChange = (e) => {
    setFixtureForm({ ...fixtureForm, [e.target.name]: e.target.value });
    setFixtureSubmitError(null);
  };

  const handleFixtureSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTournament || fixtureConflict) return;
    if (fixtureForm.team_a_id === fixtureForm.team_b_id) {
      alert('Team A and Team B must be different');
      return;
    }
    const payload = {
      team_a_id: fixtureForm.team_a_id,
      team_b_id: fixtureForm.team_b_id,
      match_date: fixtureForm.match_date,
      start_time: fixtureStart,
      end_time: fixtureEnd,
      stage: fixtureForm.stage
    };
    try {
      if (editingFixtureId) {
        const existing = fixtures.find((f) => f.id === editingFixtureId);
        await axios.put(`${API}/matches/${editingFixtureId}`, {
          ...payload,
          result: existing?.result || '',
          outcome: existing?.outcome || 'Not Played',
          winner_team_id: existing?.winner_team_id || null
        });
      } else {
        await axios.post(`${API}/tournaments/${selectedTournament.id}/matches`, payload);
      }
      setFixtureForm(emptyFixtureForm);
      setEditingFixtureId(null);
      setFixtureSubmitError(null);
      refreshTournamentData();
    } catch (err) {
      if (err.response?.status === 409) {
        setFixtureSubmitError(err.response.data.error);
      } else {
        setFixtureSubmitError('Failed to save fixture.');
      }
    }
  };

  const handleFixtureEdit = (f) => {
    const sh = f.start_time?.substring(0, 5);
    const eh = f.end_time?.substring(0, 5);
    const [sHH, sMM] = sh ? sh.split(':') : ['', ''];
    const [eHH, eMM] = eh ? eh.split(':') : ['', ''];
    const sHour24 = parseInt(sHH, 10);
    const eHour24 = parseInt(eHH, 10);

    setFixtureForm({
      team_a_id: f.team_a_id || '',
      team_b_id: f.team_b_id || '',
      match_date: f.match_date ? f.match_date.substring(0, 10) : '',
      start_hour: sHH ? String(sHour24 % 12 === 0 ? 12 : sHour24 % 12).padStart(2, '0') : '',
      start_min: sMM || '',
      start_ampm: sHour24 >= 12 ? 'PM' : 'AM',
      end_hour: eHH ? String(eHour24 % 12 === 0 ? 12 : eHour24 % 12).padStart(2, '0') : '',
      end_min: eMM || '',
      end_ampm: eHour24 >= 12 ? 'PM' : 'AM',
      stage: f.stage || 'League'
    });
    setEditingFixtureId(f.id);
    setFixtureSubmitError(null);
  };

  const handleFixtureClearOrCancel = () => {
    setFixtureForm(emptyFixtureForm);
    setEditingFixtureId(null);
    setFixtureSubmitError(null);
  };

  const confirmDeleteFixture = async () => {
    if (!deleteFixtureTarget) return;
    await axios.delete(`${API}/matches/${deleteFixtureTarget.id}`);
    setDeleteFixtureTarget(null);
    refreshTournamentData();
  };

  const openResultModal = (f) => {
    setResultTarget(f);
    setResultForm({
      outcome: f.outcome || 'Not Played',
      winner_team_id: f.winner_team_id || '',
      result: f.result || ''
    });
  };

  const submitResult = async () => {
    if (!resultTarget) return;
    await axios.put(`${API}/matches/${resultTarget.id}`, {
      team_a_id: resultTarget.team_a_id,
      team_b_id: resultTarget.team_b_id,
      match_date: resultTarget.match_date ? resultTarget.match_date.substring(0, 10) : null,
      start_time: resultTarget.start_time,
      end_time: resultTarget.end_time,
      stage: resultTarget.stage,
      result: resultForm.result,
      outcome: resultForm.outcome,
      winner_team_id: resultForm.outcome === 'Team A Won' ? resultTarget.team_a_id
        : resultForm.outcome === 'Team B Won' ? resultTarget.team_b_id
        : null
    });
    setResultTarget(null);
    refreshTournamentData();
  };

  // --- CSV template + import ---

  const handleDownloadTemplate = () => {
    const teamNames = registeredTeams.map((t) => t.name).join(' | ');
    let csv = 'Team A,Team B,Date,Start Time,End Time,Stage\n';
    if (registeredTeams.length >= 2) {
      csv += `${registeredTeams[0].name},${registeredTeams[1].name},2026-08-01,06:00,10:00,League\n`;
    } else {
      csv += 'Sample Team A,Sample Team B,2026-08-01,06:00,10:00,League\n';
    }
    csv += `\n# Registered teams (copy exact names): ${teamNames}\n# Time format: 24-hour HH:MM (e.g. 14:30 for 2:30 PM)\n`;
    downloadCSV(csv, `fixture_template_${selectedTournament.name.replace(/\s/g, '_')}.csv`);
  };

  const handleUploadCSV = (e) => {
    const file = e.target.files[0];
    if (!file || !selectedTournament) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data.filter((r) => r['Team A'] && r['Team B']);
        const matches = [];
        const nameErrors = [];
        rows.forEach((row, idx) => {
          const teamA = registeredTeams.find(
            (t) => t.name.trim().toLowerCase() === (row['Team A'] || '').trim().toLowerCase()
          );
          const teamB = registeredTeams.find(
            (t) => t.name.trim().toLowerCase() === (row['Team B'] || '').trim().toLowerCase()
          );
          if (!teamA || !teamB) {
            nameErrors.push(`Row ${idx + 1}: "${row['Team A']}" or "${row['Team B']}" not found in registered teams`);
            return;
          }
          matches.push({
            team_a_id: teamA.id,
            team_b_id: teamB.id,
            match_date: row['Date'] || null,
            start_time: row['Start Time'] || null,
            end_time: row['End Time'] || null,
            stage: row['Stage'] || 'League'
          });
        });

        if (matches.length === 0) {
          setImportMessage({ type: 'error', text: 'No valid rows found. Check team names match exactly.' });
          return;
        }

        try {
          const res = await axios.post(`${API}/tournaments/${selectedTournament.id}/matches/bulk`, { matches });
          const allErrors = [...nameErrors, ...(res.data.errors || []).map((e) => `Row ${e.row}: ${e.error}`)];
          setImportMessage({
            type: allErrors.length > 0 ? 'warning' : 'success',
            text: `${res.data.created} fixture(s) created.` + (allErrors.length > 0 ? ` ${allErrors.length} row(s) skipped: ${allErrors.join('; ')}` : '')
          });
          refreshTournamentData();
        } catch (err) {
          setImportMessage({ type: 'error', text: 'Failed to import fixtures.' });
        }
      },
      error: () => {
        setImportMessage({ type: 'error', text: 'Failed to read CSV file.' });
      }
    });
    e.target.value = '';
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Tournaments</h1>

      <div className="layout-row">
        <div className="card form-card">
          <h2>{editingTId ? 'Edit Tournament' : 'Create Tournament'}</h2>
          <form onSubmit={handleTSubmit} className="form-stack">
            <div>
              <label>Tournament Name *</label>
              <input name="name" value={tForm.name} onChange={handleTFormChange} required />
            </div>
            <div>
              <label>Total Teams</label>
              <input type="number" name="total_teams" value={tForm.total_teams} onChange={handleTFormChange} />
            </div>
            <div>
              <label>Start Date</label>
              <input type="date" name="start_date" value={tForm.start_date} onChange={handleTFormChange} />
            </div>
            <div>
              <label>Status</label>
              <select name="status" value={tForm.status} onChange={handleTFormChange}>
                <option value="Upcoming">Upcoming</option>
                <option value="Registration Open">Registration Open</option>
                <option value="Live">Live</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label>Prize Money (₹)</label>
              <input type="number" name="prize_money" value={tForm.prize_money} onChange={handleTFormChange} />
            </div>
            <div className="button-row">
              <button type="submit" className="btn-primary">{editingTId ? 'Update' : 'Create'}</button>
              <button type="button" className="btn-secondary" onClick={handleTClearOrCancel}>
                {editingTId ? 'Cancel' : 'Clear'}
              </button>
            </div>
          </form>
        </div>

        <div className="card list-card">
          <h2>All Tournaments</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th><th>Teams</th><th>Matches</th><th>Start Date</th>
                  <th>Status</th><th>Prize</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tournaments.length === 0 ? (
                  <tr><td colSpan="7" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No tournaments yet</td></tr>
                ) : (
                  tournaments.map((t) => (
                    <tr key={t.id} onClick={() => selectTournament(t)} style={{ cursor: 'pointer' }}>
                      <td><strong>{t.name}</strong></td>
                      <td>{t.registered_teams}{t.total_teams ? ` / ${t.total_teams}` : ''}</td>
                      <td>{t.total_matches}</td>
                      <td>{t.start_date ? t.start_date.substring(0, 10) : ''}</td>
                      <td><span className={`status-badge status-${(t.status || '').replace(/\s/g, '').toLowerCase()}`}>{t.status}</span></td>
                      <td>₹{t.prize_money || 0}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="action-buttons">
                          <button className="btn-edit" onClick={() => handleTEdit(t)}>Edit</button>
                          <button className="btn-delete" onClick={() => setDeleteTournamentTarget(t)}>Delete</button>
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

      {selectedTournament && (
        <div className="card" style={{ marginTop: 20 }}>
          <h2>{selectedTournament.name}</h2>
          <div className="tab-row">
            <button className={activeTab === 'teams' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('teams')}>
              Registered Teams ({registeredTeams.length})
            </button>
            <button className={activeTab === 'fixtures' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('fixtures')}>
              Fixtures ({fixtures.length})
            </button>
            <button className={activeTab === 'points' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('points')}>
              Points Table
            </button>
          </div>

          {activeTab === 'teams' && (
            <>
              <div className="payments-toolbar">
                <select value={addTeamId} onChange={(e) => setAddTeamId(e.target.value)}>
                  <option value="">-- Select team to register --</option>
                  {availableTeamsToAdd.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                <button className="btn-primary" style={{ flex: '0 0 auto' }} onClick={handleAddTeam} disabled={!addTeamId}>
                  Add Team
                </button>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>Team</th><th>Captain</th><th>Mobile</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {registeredTeams.length === 0 ? (
                      <tr><td colSpan="4" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No teams registered yet</td></tr>
                    ) : (
                      registeredTeams.map((t) => (
                        <tr key={t.id}>
                          <td>{t.name}</td>
                          <td>{t.captain_name}</td>
                          <td>{t.mobile}</td>
                          <td><button className="btn-delete" onClick={() => handleRemoveTeam(t.id)}>Remove</button></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {activeTab === 'fixtures' && (
            <>
              <div className="layout-row" style={{ marginBottom: 16 }}>
                <div className="card form-card" style={{ boxShadow: 'none', border: '1px solid #e4e7ec' }}>
                  <h2>{editingFixtureId ? 'Edit Fixture' : 'Add Fixture'}</h2>

                  {fixtureConflict?.invalidRange && (
                    <div className="warning-box">⚠️ End time must be after start time.</div>
                  )}
                  {fixtureConflict?.type === 'booking' && (
                    <div className="warning-box">
                      ⚠️ Ground already booked by <strong>{fixtureConflict.team_name}</strong> ({to12Hour(fixtureConflict.start_time?.substring(0,5))} - {to12Hour(fixtureConflict.end_time?.substring(0,5))}, {fixtureConflict.status}).
                    </div>
                  )}
                  {fixtureConflict?.type === 'fixture' && (
                    <div className="warning-box">
                      ⚠️ Overlaps with fixture <strong>{fixtureConflict.team_a_name} vs {fixtureConflict.team_b_name}</strong> ({to12Hour(fixtureConflict.start_time?.substring(0,5))} - {to12Hour(fixtureConflict.end_time?.substring(0,5))}).
                    </div>
                  )}
                  {fixtureSubmitError && (
                    <div className="warning-box">⚠️ {fixtureSubmitError}</div>
                  )}

                  <form onSubmit={handleFixtureSubmit} className="form-stack">
                    <div>
                      <label>Team A *</label>
                      <select name="team_a_id" value={fixtureForm.team_a_id} onChange={handleFixtureChange} required>
                        <option value="">-- Select --</option>
                        {registeredTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label>Team B *</label>
                      <select name="team_b_id" value={fixtureForm.team_b_id} onChange={handleFixtureChange} required>
                        <option value="">-- Select --</option>
                        {registeredTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label>Match Date *</label>
                      <input type="date" name="match_date" value={fixtureForm.match_date} onChange={handleFixtureChange} required />
                    </div>
                    <div>
                      <label>Start Time *</label>
                      <div className="time-row">
                        <select name="start_hour" value={fixtureForm.start_hour} onChange={handleFixtureChange} required>
                          <option value="">HH</option>
                          {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
                        </select>
                        <select name="start_min" value={fixtureForm.start_min} onChange={handleFixtureChange} required>
                          <option value="">MM</option>
                          {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <select name="start_ampm" value={fixtureForm.start_ampm} onChange={handleFixtureChange}>
                          <option value="AM">AM</option>
                          <option value="PM">PM</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label>End Time *</label>
                      <div className="time-row">
                        <select name="end_hour" value={fixtureForm.end_hour} onChange={handleFixtureChange} required>
                          <option value="">HH</option>
                          {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
                        </select>
                        <select name="end_min" value={fixtureForm.end_min} onChange={handleFixtureChange} required>
                          <option value="">MM</option>
                          {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <select name="end_ampm" value={fixtureForm.end_ampm} onChange={handleFixtureChange}>
                          <option value="AM">AM</option>
                          <option value="PM">PM</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label>Stage</label>
                      <select name="stage" value={fixtureForm.stage} onChange={handleFixtureChange}>
                        {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="button-row">
                      <button type="submit" className="btn-primary" disabled={!!fixtureConflict}>
                        {editingFixtureId ? 'Update' : 'Add Fixture'}
                      </button>
                      <button type="button" className="btn-secondary" onClick={handleFixtureClearOrCancel}>
                        {editingFixtureId ? 'Cancel' : 'Clear'}
                      </button>
                    </div>
                  </form>
                </div>

                <div className="card list-card" style={{ boxShadow: 'none', border: '1px solid #e4e7ec' }}>
                  <h2>Bulk Import via CSV</h2>
                  <p style={{ fontSize: 12.5, color: '#555', marginBottom: 12, lineHeight: 1.5 }}>
                    Download the template, fill in matchups in Excel using exact registered team names and 24-hour times (e.g. 14:30), then upload it back to create many fixtures at once.
                  </p>
                  <div className="button-row" style={{ borderTop: 'none', paddingTop: 0 }}>
                    <button type="button" className="btn-secondary" onClick={handleDownloadTemplate}>
                      Download Template
                    </button>
                    <label className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                      Upload CSV
                      <input type="file" accept=".csv" onChange={handleUploadCSV} style={{ display: 'none' }} />
                    </label>
                  </div>
                  {importMessage && (
                    <div className={importMessage.type === 'error' ? 'warning-box' : 'info-box'} style={{ marginTop: 12 }}>
                      {importMessage.text}
                    </div>
                  )}
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th><th>Start</th><th>End</th><th>Stage</th><th>Team A</th><th>Team B</th>
                      <th>Result</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fixtures.length === 0 ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No fixtures yet</td></tr>
                    ) : (
                      fixtures.map((f) => (
                        <tr key={f.id}>
                          <td>{f.match_date ? f.match_date.substring(0, 10) : '—'}</td>
                          <td>{to12Hour(f.start_time?.substring(0,5))}</td>
                          <td>{to12Hour(f.end_time?.substring(0,5))}</td>
                          <td>{f.stage}</td>
                          <td>{f.team_a_name}</td>
                          <td>{f.team_b_name}</td>
                          <td>
                            {f.outcome === 'Not Played' ? (
                              <span className="status-badge status-pending">Not Played</span>
                            ) : (
                              <span title={f.result}>{f.outcome}{f.winner_name ? ` — ${f.winner_name}` : ''}</span>
                            )}
                          </td>
                          <td>
                            <div className="action-buttons">
                              <button className="btn-payment" onClick={() => openResultModal(f)}>Result</button>
                              <button className="btn-edit" onClick={() => handleFixtureEdit(f)}>Edit</button>
                              <button className="btn-delete" onClick={() => setDeleteFixtureTarget(f)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {activeTab === 'points' && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Team</th><th>Played</th><th>Won</th><th>Lost</th><th>Tied</th><th>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No standings yet — play some matches first</td></tr>
                  ) : (
                    standings.map((s, idx) => (
                      <tr key={s.team_id}>
                        <td><strong>{idx + 1}. {s.team_name}</strong></td>
                        <td>{s.played}</td>
                        <td>{s.won}</td>
                        <td>{s.lost}</td>
                        <td>{s.tied}</td>
                        <td><strong>{s.points}</strong></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {deleteTournamentTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Delete tournament?</h3>
            <p>This will permanently delete <strong>{deleteTournamentTarget.name}</strong>, all its registered teams, and all fixtures. This cannot be undone.</p>
            <div className="modal-buttons">
              <button className="btn-secondary" onClick={() => setDeleteTournamentTarget(null)}>Cancel</button>
              <button className="btn-delete-confirm" onClick={confirmDeleteTournament}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {deleteFixtureTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Delete fixture?</h3>
            <p>Delete the match between <strong>{deleteFixtureTarget.team_a_name}</strong> and <strong>{deleteFixtureTarget.team_b_name}</strong>?</p>
            <div className="modal-buttons">
              <button className="btn-secondary" onClick={() => setDeleteFixtureTarget(null)}>Cancel</button>
              <button className="btn-delete-confirm" onClick={confirmDeleteFixture}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {resultTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Record Result</h3>
            <p><strong>{resultTarget.team_a_name}</strong> vs <strong>{resultTarget.team_b_name}</strong></p>
            <div className="form-stack">
              <div>
                <label>Outcome</label>
                <select value={resultForm.outcome} onChange={(e) => setResultForm({ ...resultForm, outcome: e.target.value })}>
                  <option value="Not Played">Not Played</option>
                  <option value="Team A Won">{resultTarget.team_a_name} Won</option>
                  <option value="Team B Won">{resultTarget.team_b_name} Won</option>
                  <option value="Tie">Tie</option>
                  <option value="No Result">No Result</option>
                </select>
              </div>
              <div>
                <label>Result Description</label>
                <textarea
                  placeholder="e.g. Won by 5 wickets"
                  value={resultForm.result}
                  onChange={(e) => setResultForm({ ...resultForm, result: e.target.value })}
                />
              </div>
            </div>
            <div className="modal-buttons" style={{ marginTop: 14 }}>
              <button className="btn-secondary" onClick={() => setResultTarget(null)}>Cancel</button>
              <button className="btn-primary" onClick={submitResult}>Save Result</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TournamentsPage;
