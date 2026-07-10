import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';

interface CostEstimate {
  id: string;
  project_id: string;
  category: string;
  item: string;
  quantity: number;
  unit: string;
  unit_cost_kes: number;
  total_cost_kes: number;
  supplier: string;
  notes: string;
}

interface Project {
  id: string;
  name: string;
  total_area_sqm: number;
  estimated_cost_kes: number;
}

interface CostSummary {
  categories: { category: string; total: number }[];
  grand_total_kes: number;
}

const CATEGORY_COLORS = ['#0ea5e9', '#22c55e', '#f97316', '#a855f7', '#ef4444', '#06b6d4', '#ec4899', '#84cc16', '#f59e0b', '#6366f1'];
const CATEGORIES = ['foundation', 'walls', 'roofing', 'flooring', 'plumbing', 'electrical', 'finishing', 'labor', 'permits', 'landscaping'];

export default function CostEstimator() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [estimates, setEstimates] = useState<CostEstimate[]>([]);
  const [summary, setSummary] = useState<CostSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ category: 'foundation', item: '', quantity: 0, unit: 'pcs', unit_cost_kes: 0, supplier: '', notes: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.projects.list().then(p => {
      const list = p as Project[];
      setProjects(list);
      if (list.length > 0) setSelectedProject(list[0].id);
    }).catch(() => setError('Failed to load projects'));
  }, []);

  useEffect(() => {
    if (selectedProject) {
      setLoading(true);
      setError(null);
      Promise.all([
        api.costs.list(selectedProject),
        api.costs.summary(selectedProject),
      ]).then(([est, sum]) => {
        setEstimates(est as CostEstimate[]);
        setSummary(sum as CostSummary);
      }).catch(() => setError('Failed to load cost data'))
        .finally(() => setLoading(false));
    }
  }, [selectedProject]);

  const reloadCosts = async () => {
    if (!selectedProject) return;
    const [est, sum] = await Promise.all([
      api.costs.list(selectedProject),
      api.costs.summary(selectedProject),
    ]);
    setEstimates(est as CostEstimate[]);
    setSummary(sum as CostSummary);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) { setError('Select a project first'); return; }
    setSubmitting(true);
    setError(null);
    try {
      await api.costs.create(selectedProject, form);
      setShowForm(false);
      setForm({ category: 'foundation', item: '', quantity: 0, unit: 'pcs', unit_cost_kes: 0, supplier: '', notes: '' });
      await reloadCosts();
    } catch (err) {
      setError('Failed to add cost item');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this cost item?')) return;
    try {
      await api.costs.delete(id);
      await reloadCosts();
    } catch (err) {
      setError('Failed to delete cost item');
    }
  };

  const projectData = projects.find(p => p.id === selectedProject);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-surface-900">Cost Estimator</h1>
          <p className="text-surface-500 mt-1">Estimate construction costs with Kenya market pricing</p>
        </div>
        <button className="btn-primary" disabled={!selectedProject} onClick={() => setShowForm(true)}>+ Add Cost Item</button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
          <button className="ml-2 font-medium" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Project Selector */}
      <select className="select-field w-72" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
        <option value="">Select a project</option>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      {loading ? (
        <div className="grid grid-cols-2 gap-6">
          <div className="card h-80 animate-pulse bg-surface-100" />
          <div className="card h-80 animate-pulse bg-surface-100" />
        </div>
      ) : summary ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card">
              <div className="text-sm text-surface-500">Total Estimated Cost</div>
              <div className="text-3xl font-bold text-primary-600 mt-1">{formatKES(summary.grand_total_kes)}</div>
            </div>
            {projectData && (
              <>
                <div className="card">
                  <div className="text-sm text-surface-500">Cost per m²</div>
                  <div className="text-3xl font-bold text-accent-600 mt-1">
                    {formatKES(projectData.total_area_sqm > 0 ? summary.grand_total_kes / projectData.total_area_sqm : 0)}
                  </div>
                </div>
                <div className="card">
                  <div className="text-sm text-surface-500">Budget Variance</div>
                  <div className={`text-3xl font-bold mt-1 ${projectData.estimated_cost_kes > 0 && summary.grand_total_kes > projectData.estimated_cost_kes ? 'text-red-600' : 'text-green-600'}`}>
                    {formatKES(Math.abs(projectData.estimated_cost_kes - summary.grand_total_kes))}
                    <span className="text-sm font-normal ml-2">{summary.grand_total_kes > projectData.estimated_cost_kes ? 'over' : 'under'}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card">
              <h3 className="font-semibold text-surface-800 mb-4">Cost Breakdown by Category</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={summary.categories} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `${(v / 1000000).toFixed(1)}M`} />
                  <YAxis type="category" dataKey="category" tick={{ fontSize: 11 }} width={100} />
                  <Tooltip formatter={(v: number) => formatKES(v)} />
                  <Bar dataKey="total" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <h3 className="font-semibold text-surface-800 mb-4">Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={summary.categories}
                    dataKey="total"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ category, percent }) => `${capitalizeFirst(category)} ${(percent * 100).toFixed(0)}%`}
                  >
                    {summary.categories.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatKES(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Cost Items Table */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Detailed Cost Items ({estimates.length})</h3>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Item</th>
                    <th className="text-right">Quantity</th>
                    <th>Unit</th>
                    <th className="text-right">Unit Cost</th>
                    <th className="text-right">Total</th>
                    <th>Supplier</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {estimates.map(est => (
                    <tr key={est.id}>
                      <td>
                        <span className="badge bg-primary-100 text-primary-700">{capitalizeFirst(est.category)}</span>
                      </td>
                      <td className="font-medium">{est.item}</td>
                      <td className="text-right">{est.quantity.toLocaleString()}</td>
                      <td>{est.unit}</td>
                      <td className="text-right">{formatKES(est.unit_cost_kes)}</td>
                      <td className="text-right font-semibold">{formatKES(est.total_cost_kes)}</td>
                      <td className="text-surface-500">{est.supplier}</td>
                      <td>
                        <button className="text-red-400 hover:text-red-600 text-xs" onClick={() => handleDelete(est.id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="card text-center py-16">
          <div className="text-4xl mb-4">💰</div>
          <h3 className="text-lg font-semibold text-surface-700">Select a project to view cost estimates</h3>
        </div>
      )}

      {/* Add Cost Item Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-xl font-bold">Add Cost Item</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="label">Category</label>
                <select className="select-field" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{capitalizeFirst(c)}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Item Description</label>
                <input className="input-field" required value={form.item} onChange={e => setForm(f => ({ ...f, item: e.target.value }))} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label">Quantity</label>
                  <input type="number" className="input-field" required value={form.quantity || ''} onChange={e => setForm(f => ({ ...f, quantity: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Unit</label>
                  <input className="input-field" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Unit Cost (KES)</label>
                  <input type="number" className="input-field" required value={form.unit_cost_kes || ''} onChange={e => setForm(f => ({ ...f, unit_cost_kes: parseFloat(e.target.value) || 0 }))} />
                </div>
              </div>
              <div>
                <label className="label">Supplier</label>
                <input className="input-field" value={form.supplier} onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))} />
              </div>
              <div>
                <label className="label">Notes</label>
                <textarea className="input-field" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Adding...' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
