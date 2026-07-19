import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:5001/api/teams';

const emptyForm = {
  name: '', captain_name: '', mobile: '', alt_mobile: '',
  city: '', fav_format: '', fav_ball: '', notes: ''
};

function App() {
  const [teams, setTeams] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchTeams = async () => {
    const res = await axios.get(API_URL);
    setTeams(res.data);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await axios.put(`${API_URL}/${editingId}`, form);
    } else {
      await axios.post(API_URL, form);
    }
    setForm(emptyForm);
    setEditingId(null);
    fetchTeams();
  };

  const handleEdit = (team) => {
    setForm({
      name: team.name || '',
      captain_name: team.captain_name || '',
      mobile: team.mobile || '',
      alt_mobile: team.alt_mobile || '',
      city: team.city || '',
      fav_format: team.fav_format || '',
      fav_ball: team.fav_ball || '',
      notes: team.notes || ''
    });
    setEditingId(team.id);
  };

  const handleCancelEdit = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await axios.delete(`${API_URL}/${deleteTarget.id}`);
    if (editingId === deleteTarget.id) handleCancelEdit();
    setDeleteTarget(null);
    fetchTeams();
  };

  const filteredTeams = teams.filter((team) => {
    const q = search.toLowerCase();
    return (
      team.name?.toLowerCase().includes(q) ||
      team.captain_name?.toLowerCase().includes(q) ||
      team.mobile?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-container">
      <h1 className="page-title">Team Management</h1>

      <div className="layout-row">
        <div className="card form-card">
          <h2>{editingId ? 'Edit Team' : 'Add Team'}</h2>
          <form onSubmit={handleSubmit} className="form-stack">
            <div>
              <label>Team Name *</label>
              <input name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div>
              <label>Captain Name *</label>
              <input name="captain_name" value={form.captain_name} onChange={handleChange} required />
            </div>
            <div>
              <label>Mobile Number *</label>
              <input name="mobile" value={form.mobile} onChange={handleChange} required />
            </div>
            <div>
              <label>Alternate Number</label>
              <input name="alt_mobile" value={form.alt_mobile} onChange={handleChange} />
            </div>
            <div>
              <label>City / Area</label>
              <input name="city" value={form.city} onChange={handleChange} />
            </div>
            <div>
              <label>Favourite Format</label>
              <input name="fav_format" value={form.fav_format} onChange={handleChange} />
            </div>
            <div>
              <label>Favourite Ball</label>
              <input name="fav_ball" value={form.fav_ball} onChange={handleChange} />
            </div>
            <div>
              <label>Notes</label>
              <textarea name="notes" value={form.notes} onChange={handleChange} />
            </div>
            <div className="button-row">
              <button type="submit" className="btn-primary">
                {editingId ? 'Update Team' : 'Save Team'}
              </button>
              {editingId && (
                <button type="button" className="btn-secondary" onClick={handleCancelEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card list-card">
          <h2>All Teams</h2>
          <input
            type="text"
            placeholder="Search by team, captain, or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ marginBottom: 14 }}
          />
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Team</th><th>Captain</th><th>Mobile</th><th>City</th>
                  <th>Format</th><th>Ball</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTeams.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', color: '#888', padding: 20 }}>
                      No teams found
                    </td>
                  </tr>
                ) : (
                  filteredTeams.map((team) => (
                    <tr key={team.id}>
                      <td>{team.name}</td>
                      <td>{team.captain_name}</td>
                      <td>{team.mobile}</td>
                      <td>{team.city}</td>
                      <td>{team.fav_format}</td>
                      <td>{team.fav_ball}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-edit" onClick={() => handleEdit(team)}>Edit</button>
                          <button className="btn-delete" onClick={() => setDeleteTarget(team)}>Delete</button>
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
            <h3>Delete team?</h3>
            <p>
              Are you sure you want to delete <strong>{deleteTarget.name}</strong>?
              This cannot be undone.
            </p>
            <div className="modal-buttons">
              <button className="btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn-delete-confirm" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
