import { useState, useEffect } from 'react';
import axios from 'axios';

const API = 'http://localhost:5001/api';

const emptyUmpire = { name: '', mobile: '', preferred_formats: '' };
const emptyInventory = { item_type: 'ball', name: '', quantity: '', reorder_level: '5', last_order_date: '' };
const emptyExpense = { category: '', description: '', amount: '', date: '', paid_by_name: 'Karthi' };

function MorePage() {
  const [activeTab, setActiveTab] = useState('umpires');

  return (
    <div className="page-container">
      <h1 className="page-title">More</h1>
      <div className="tab-row">
        <button className={activeTab === 'umpires' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('umpires')}>Umpires</button>
        <button className={activeTab === 'inventory' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('inventory')}>Inventory</button>
        <button className={activeTab === 'expenses' ? 'tab-btn active' : 'tab-btn'} onClick={() => setActiveTab('expenses')}>Expenses</button>
      </div>

      {activeTab === 'umpires' && <UmpiresTab />}
      {activeTab === 'inventory' && <InventoryTab />}
      {activeTab === 'expenses' && <ExpensesTab />}
    </div>
  );
}

function UmpiresTab() {
  const [umpires, setUmpires] = useState([]);
  const [form, setForm] = useState(emptyUmpire);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchUmpires = async () => {
    const res = await axios.get(`${API}/umpires`);
    setUmpires(res.data);
  };

  useEffect(() => { fetchUmpires(); }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await axios.put(`${API}/umpires/${editingId}`, form);
    } else {
      await axios.post(`${API}/umpires`, form);
    }
    setForm(emptyUmpire);
    setEditingId(null);
    fetchUmpires();
  };

  const handleEdit = (u) => {
    setForm({ name: u.name || '', mobile: u.mobile || '', preferred_formats: u.preferred_formats || '' });
    setEditingId(u.id);
  };

  const handleClearOrCancel = () => {
    setForm(emptyUmpire);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await axios.delete(`${API}/umpires/${deleteTarget.id}`);
    if (editingId === deleteTarget.id) handleClearOrCancel();
    setDeleteTarget(null);
    fetchUmpires();
  };

  const filtered = umpires.filter((u) => {
    const q = search.toLowerCase();
    return u.name?.toLowerCase().includes(q) || u.mobile?.toLowerCase().includes(q);
  });

  return (
    <div className="layout-row">
      <div className="card form-card">
        <h2>{editingId ? 'Edit Umpire' : 'Add Umpire'}</h2>
        <form onSubmit={handleSubmit} className="form-stack">
          <div>
            <label>Name *</label>
            <input name="name" value={form.name} onChange={handleChange} required />
          </div>
          <div>
            <label>Mobile Number *</label>
            <input name="mobile" value={form.mobile} onChange={handleChange} required />
          </div>
          <div>
            <label>Preferred Formats</label>
            <input name="preferred_formats" placeholder="e.g. T20, Hundred" value={form.preferred_formats} onChange={handleChange} />
          </div>
          <div className="button-row">
            <button type="submit" className="btn-primary">{editingId ? 'Update' : 'Save Umpire'}</button>
            <button type="button" className="btn-secondary" onClick={handleClearOrCancel}>
              {editingId ? 'Cancel' : 'Clear'}
            </button>
          </div>
        </form>
      </div>

      <div className="card list-card">
        <h2>All Umpires</h2>
        <input
          type="text"
          placeholder="Search by name or mobile..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 14 }}
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Name</th><th>Mobile</th><th>Preferred Formats</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="4" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No umpires found</td></tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.mobile}</td>
                    <td>{u.preferred_formats}</td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn-edit" onClick={() => handleEdit(u)}>Edit</button>
                        <button className="btn-delete" onClick={() => setDeleteTarget(u)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {deleteTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Delete umpire?</h3>
            <p>Are you sure you want to delete <strong>{deleteTarget.name}</strong>?</p>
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

function InventoryTab() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyInventory);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchItems = async () => {
    const res = await axios.get(`${API}/inventory`);
    setItems(res.data);
  };

  useEffect(() => { fetchItems(); }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await axios.put(`${API}/inventory/${editingId}`, form);
    } else {
      await axios.post(`${API}/inventory`, form);
    }
    setForm(emptyInventory);
    setEditingId(null);
    fetchItems();
  };

  const handleEdit = (item) => {
    setForm({
      item_type: item.item_type || 'ball',
      name: item.name || '',
      quantity: item.quantity ?? '',
      reorder_level: item.reorder_level ?? 5,
      last_order_date: item.last_order_date ? item.last_order_date.substring(0, 10) : ''
    });
    setEditingId(item.id);
  };

  const handleClearOrCancel = () => {
    setForm(emptyInventory);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await axios.delete(`${API}/inventory/${deleteTarget.id}`);
    if (editingId === deleteTarget.id) handleClearOrCancel();
    setDeleteTarget(null);
    fetchItems();
  };

  const lowStockCount = items.filter((i) => parseInt(i.quantity) <= parseInt(i.reorder_level)).length;

  return (
    <div className="layout-row">
      <div className="card form-card">
        <h2>{editingId ? 'Edit Item' : 'Add Item'}</h2>
        <form onSubmit={handleSubmit} className="form-stack">
          <div>
            <label>Item Type *</label>
            <select name="item_type" value={form.item_type} onChange={handleChange}>
              <option value="ball">Ball</option>
              <option value="trophy">Trophy</option>
            </select>
          </div>
          <div>
            <label>Name *</label>
            <input name="name" placeholder="e.g. White Kookaburra" value={form.name} onChange={handleChange} required />
          </div>
          <div>
            <label>Quantity *</label>
            <input type="number" name="quantity" value={form.quantity} onChange={handleChange} required />
          </div>
          <div>
            <label>Reorder Level</label>
            <input type="number" name="reorder_level" value={form.reorder_level} onChange={handleChange} />
          </div>
          <div>
            <label>Last Order Date</label>
            <input type="date" name="last_order_date" value={form.last_order_date} onChange={handleChange} />
          </div>
          <div className="button-row">
            <button type="submit" className="btn-primary">{editingId ? 'Update' : 'Save Item'}</button>
            <button type="button" className="btn-secondary" onClick={handleClearOrCancel}>
              {editingId ? 'Cancel' : 'Clear'}
            </button>
          </div>
        </form>
      </div>

      <div className="card list-card">
        <h2>Inventory</h2>
        {lowStockCount > 0 && (
          <div className="warning-box">⚠️ {lowStockCount} item(s) at or below reorder level</div>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Type</th><th>Name</th><th>Quantity</th><th>Reorder Level</th><th>Last Ordered</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No inventory items yet</td></tr>
              ) : (
                items.map((item) => {
                  const isLow = parseInt(item.quantity) <= parseInt(item.reorder_level);
                  return (
                    <tr key={item.id} style={isLow ? { backgroundColor: '#fff5f5' } : {}}>
                      <td style={{ textTransform: 'capitalize' }}>{item.item_type}</td>
                      <td>{item.name}</td>
                      <td>{isLow ? <strong style={{ color: '#e03131' }}>{item.quantity}</strong> : item.quantity}</td>
                      <td>{item.reorder_level}</td>
                      <td>{item.last_order_date ? item.last_order_date.substring(0, 10) : '—'}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-edit" onClick={() => handleEdit(item)}>Edit</button>
                          <button className="btn-delete" onClick={() => setDeleteTarget(item)}>Delete</button>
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

      {deleteTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Delete item?</h3>
            <p>Are you sure you want to delete <strong>{deleteTarget.name}</strong>?</p>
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

function ExpensesTab() {
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState(emptyExpense);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchExpenses = async () => {
    const res = await axios.get(`${API}/expenses`);
    setExpenses(res.data);
  };

  useEffect(() => { fetchExpenses(); }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await axios.put(`${API}/expenses/${editingId}`, form);
    } else {
      await axios.post(`${API}/expenses`, form);
    }
    setForm(emptyExpense);
    setEditingId(null);
    fetchExpenses();
  };

  const handleEdit = (exp) => {
    setForm({
      category: exp.category || '',
      description: exp.description || '',
      amount: exp.amount || '',
      date: exp.date ? exp.date.substring(0, 10) : '',
      paid_by_name: exp.paid_by_name || 'Karthi'
    });
    setEditingId(exp.id);
  };

  const handleClearOrCancel = () => {
    setForm(emptyExpense);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await axios.delete(`${API}/expenses/${deleteTarget.id}`);
    if (editingId === deleteTarget.id) handleClearOrCancel();
    setDeleteTarget(null);
    fetchExpenses();
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);

  return (
    <div className="layout-row">
      <div className="card form-card">
        <h2>{editingId ? 'Edit Expense' : 'Add Expense'}</h2>
        <form onSubmit={handleSubmit} className="form-stack">
          <div>
            <label>Category *</label>
            <input name="category" placeholder="e.g. Maintenance, Staff" value={form.category} onChange={handleChange} required />
          </div>
          <div>
            <label>Description</label>
            <textarea name="description" value={form.description} onChange={handleChange} />
          </div>
          <div>
            <label>Amount (₹) *</label>
            <input type="number" name="amount" value={form.amount} onChange={handleChange} required />
          </div>
          <div>
            <label>Date *</label>
            <input type="date" name="date" value={form.date} onChange={handleChange} required />
          </div>
          <div>
            <label>Paid By</label>
            <input name="paid_by_name" value={form.paid_by_name} onChange={handleChange} />
          </div>
          <div className="button-row">
            <button type="submit" className="btn-primary">{editingId ? 'Update' : 'Save Expense'}</button>
            <button type="button" className="btn-secondary" onClick={handleClearOrCancel}>
              {editingId ? 'Cancel' : 'Clear'}
            </button>
          </div>
        </form>
      </div>

      <div className="card list-card">
        <h2>All Expenses</h2>
        <div className="summary-bar">
          Total recorded: <strong>₹{totalExpenses.toFixed(2)}</strong> across {expenses.length} entries
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th>Paid By</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {expenses.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', color: '#888', padding: 20 }}>No expenses recorded yet</td></tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td>{exp.date ? exp.date.substring(0, 10) : ''}</td>
                    <td>{exp.category}</td>
                    <td>{exp.description || '—'}</td>
                    <td>₹{exp.amount}</td>
                    <td>{exp.paid_by_name}</td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn-edit" onClick={() => handleEdit(exp)}>Edit</button>
                        <button className="btn-delete" onClick={() => setDeleteTarget(exp)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {deleteTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3>Delete expense?</h3>
            <p>Are you sure you want to delete this <strong>{deleteTarget.category}</strong> expense of <strong>₹{deleteTarget.amount}</strong>?</p>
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

export default MorePage;
