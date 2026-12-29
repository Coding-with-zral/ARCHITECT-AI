import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst, downloadCsv } from '../utils/formatters';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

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
  budget_kes: number;
  estimated_cost_kes: number;
}

interface CostSummary {
  categories: { category: string; total: number }[];
  grand_total_kes: number;
}

const CATEGORY_COLORS = ['#0284c7', '#16a34a', '#ea580c', '#6366f1', '#dc2626', '#0891b2', '#d97706', '#4f46e5', '#65a30d', '#64748b'];
const CATEGORIES = ['foundation', 'walls', 'roofing', 'flooring', 'plumbing', 'electrical', 'finishing', 'labor', 'permits', 'landscaping'];
const EMPTY_FORM = { category: 'foundation', item: '', quantity: 1, unit: 'pcs', unit_cost_kes: 0, supplier: '', notes: '' };

export default function CostEstimator() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [estimates, setEstimates] = useState<CostEstimate[]>([]);
  const [summary, setSummary] = useState<CostSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<CostEstimate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CostEstimate | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [includeContingency, setIncludeContingency] = useState(true);
  const [includeVat, setIncludeVat] = useState(false);

  const loadProjects = async () => {
    const p = (await api.projects.list()) as Project[];
    setProjects(p);
    return p;
  };

  useEffect(() => {
    loadProjects()
      .then(list => {
        const qp = searchParams.get('project');
        if (qp && list.some(item => item.id === qp)) {
          setSelectedProject(qp);
        } else if (list.length > 0) {
          setSelectedProject(list[0].id);
        }
      })
      .catch(() => setError('Failed to load projects'));
  }, []);

  const reloadCosts = async (pid = selectedProject) => {
    if (!pid) return;
    const [est, sum] = await Promise.all([
      api.costs.list(pid),
      api.costs.summary(pid),
    ]);
    setEstimates(est as CostEstimate[]);
    setSummary(sum as CostSummary);
    await loadProjects();
  };

  useEffect(() => {
    if (!selectedProject) return;
    setLoading(true);
    setError(null);
    Promise.all([
      api.costs.list(selectedProject),
      api.costs.summary(selectedProject),
    ])
      .then(([est, sum]) => {
        setEstimates(est as CostEstimate[]);
        setSummary(sum as CostSummary);
      })
      .catch(() => setError('Failed to load cost data'))
      .finally(() => setLoading(false));
  }, [selectedProject]);

  const handleProjectChange = (pid: string) => {
    setSelectedProject(pid);
    const next = new URLSearchParams(searchParams);
    if (pid) next.set('project', pid);
    else next.delete('project');
    setSearchParams(next, { replace: true });
  };

  const openCreate = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (item: CostEstimate) => {
    setEditingItem(item);
    setForm({
      category: item.category,
      item: item.item,
      quantity: item.quantity,
      unit: item.unit,
      unit_cost_kes: item.unit_cost_kes,
      supplier: item.supplier || '',
      notes: item.notes || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSubmitting(true);
    setError(null);
    try {
      if (editingItem) {
        await api.costs.update(editingItem.id, form);
        notify('Cost item updated');
      } else {
        await api.costs.create(selectedProject, form);
        notify('Cost item added to BOQ');
      }
      setShowForm(false);
      setEditingItem(null);
      setForm(EMPTY_FORM);
      await reloadCosts();
    } catch {
      setError(`Failed to ${editingItem ? 'update' : 'add'} cost item`);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.costs.delete(deleteTarget.id);
      notify(`Removed "${deleteTarget.item}"`);
      await reloadCosts();
    } catch {
      setError('Failed to delete cost item');
    } finally {
      setDeleteTarget(null);
    }
  };

  const projectData = projects.find(p => p.id === selectedProject);
  const baseTotal = summary?.grand_total_kes || 0;
  const contingencyAmount = includeContingency ? Math.round(baseTotal * 0.1) : 0;
  const vatAmount = includeVat ? Math.round((baseTotal + contingencyAmount) * 0.16) : 0;
  const adjustedTotal = baseTotal + contingencyAmount + vatAmount;
  const budgetBaseline = projectData?.budget_kes || 0;
  const variance = budgetBaseline > 0 ? budgetBaseline - adjustedTotal : 0;

  const handleExportBoq = () => {
    if (!projectData) return;
    const rows: (string | number)[][] = estimates.map(est => [
      capitalizeFirst(est.category),
      est.item,
      est.quantity,
      est.unit,
      est.unit_cost_kes,
      est.total_cost_kes,
      est.supplier,
      est.notes,
    ]);
    rows.push(['', 'Subtotal', '', '', '', baseTotal, '', '']);
    if (includeContingency) rows.push(['', 'Contingency (10%)', '', '', '', contingencyAmount, '', '']);
    if (includeVat) rows.push(['', 'Kenya VAT (16%)', '', '', '', vatAmount, '', '']);
    rows.push(['', 'Grand Total (KES)', '', '', '', adjustedTotal, '', '']);

    downloadCsv(
      `${projectData.name.toLowerCase().replace(/\s+/g, '-')}-boq.csv`,
      ['Category', 'Item', 'Quantity', 'Unit', 'Unit Cost (KES)', 'Total (KES)', 'Supplier', 'Notes'],
      rows
    );
    notify('BOQ exported as CSV');
  };

  const [regenerating, setRegenerating] = useState(false);

  const handleRegenerateBoq = async () => {
    if (!selectedProject || !window.confirm('Replace the selected project’s existing cost and structural estimates? This cannot be undone in the app.')) return;
    setRegenerating(true);
    setError(null);
    try {
      await api.insights.recalculate({ project_id: selectedProject, confirm_replace: true, include_costs: true, include_plans: false });
      await reloadCosts(selectedProject);
      notify('BOQ recalculated from illustrative county cost & soil benchmarks');
    } catch {
      setError('Failed to regenerate BOQ from county model');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Cost Estimator</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Manage project Bills of Quantities (BOQ), Kenya 16% VAT, contingency, and budget variance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            className="btn-secondary text-sm whitespace-nowrap shrink-0"
            disabled={!selectedProject || regenerating}
            onClick={handleRegenerateBoq}
          >
            {regenerating ? 'Calculating...' : 'Auto-Generate BOQ'}
          </button>
          <button
            type="button"
            className="btn-secondary text-sm whitespace-nowrap shrink-0"
            disabled={!selectedProject || estimates.length === 0}
            onClick={handleExportBoq}
          >
            Export BOQ CSV
          </button>
          <button
            type="button"
            className="btn-primary text-sm whitespace-nowrap shrink-0"
            disabled={!selectedProject}
            onClick={openCreate}
          >
            Add Cost Item
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
          <span>{error}</span>
          <button type="button" className="font-medium underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <select
          className="select-field text-sm sm:w-80"
          value={selectedProject}
          onChange={e => handleProjectChange(e.target.value)}
        >
          <option value="">Select a project</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>

        <div className="flex flex-wrap items-center gap-5 text-sm text-surface-700">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContingency}
              onChange={e => setIncludeContingency(e.target.checked)}
              className="rounded border-surface-300 text-primary-600 focus:ring-primary-500"
            />
            <span>Contingency (10%)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeVat}
              onChange={e => setIncludeVat(e.target.checked)}
              className="rounded border-surface-300 text-primary-600 focus:ring-primary-500"
            />
            <span>Kenya VAT (16%)</span>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-surface-200 rounded-xl animate-pulse" />
          <div className="h-80 bg-surface-200 rounded-xl animate-pulse" />
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">BOQ Subtotal</div>
              <div className="text-xl font-bold font-mono tabular-nums text-surface-900 mt-1">{formatKES(baseTotal)}</div>
              <div className="text-xs text-surface-500 mt-1">{estimates.length} line items</div>
            </div>
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">Adjusted Total</div>
              <div className="text-xl font-bold font-mono tabular-nums text-primary-700 mt-1">{formatKES(adjustedTotal)}</div>
              <div className="text-xs text-surface-500 mt-1">
                {includeContingency ? '+10% cont.' : 'No cont.'} · {includeVat ? '+16% VAT' : 'Excl. VAT'}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">Cost per m²</div>
              <div className="text-xl font-bold font-mono tabular-nums text-surface-900 mt-1">
                {formatKES(projectData && projectData.total_area_sqm > 0 ? adjustedTotal / projectData.total_area_sqm : 0)}
              </div>
              <div className="text-xs text-surface-500 mt-1">
                {projectData ? `${projectData.total_area_sqm.toLocaleString()} m² gross area` : '—'}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">Budget Variance</div>
              {budgetBaseline > 0 ? (
                <>
                  <div className={`text-xl font-bold font-mono tabular-nums mt-1 ${variance < 0 ? 'text-red-600' : 'text-green-700'}`}>
                    {formatKES(Math.abs(variance))}
                  </div>
                  <div className={`text-xs font-medium mt-1 ${variance < 0 ? 'text-red-600' : 'text-green-700'}`}>
                    {variance < 0 ? 'Over budget' : 'Under budget'} ({formatKES(budgetBaseline)})
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xl font-bold text-surface-400 mt-1">Not set</div>
                  <div className="text-xs text-surface-500 mt-1">Set a budget on Projects</div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-surface-200 p-6">
              <h2 className="text-base font-semibold text-surface-900 mb-4">Breakdown by Category</h2>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={summary.categories} layout="vertical" margin={{ left: 16 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `${(v / 1000000).toFixed(1)}M`} />
                  <YAxis type="category" dataKey="category" tick={{ fontSize: 11 }} width={95} tickFormatter={v => capitalizeFirst(v)} />
                  <Tooltip formatter={(v: number) => [formatKES(v), 'Total']} />
                  <Bar dataKey="total" fill="#0284c7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-xl border border-surface-200 p-6">
              <h2 className="text-base font-semibold text-surface-900 mb-4">Cost Share Distribution</h2>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={summary.categories}
                    dataKey="total"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={95}
                    paddingAngle={2}
                    label={({ category, percent }) => `${capitalizeFirst(category)} ${(percent * 100).toFixed(0)}%`}
                  >
                    {summary.categories.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [formatKES(v), 'Total']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-surface-900">Detailed Bill of Quantities ({estimates.length})</h2>
            {estimates.length === 0 ? (
              <div className="text-center py-10 text-sm text-surface-500">
                No cost items yet. Add your first BOQ line item above.
              </div>
            ) : (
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
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {estimates.map(est => (
                      <tr key={est.id}>
                        <td className="text-xs font-medium text-surface-600">{capitalizeFirst(est.category)}</td>
                        <td>
                          <div className="font-medium text-surface-900">{est.item}</div>
                          {est.notes && <div className="text-xs text-surface-500">{est.notes}</div>}
                        </td>
                        <td className="text-right font-mono tabular-nums">{est.quantity.toLocaleString()}</td>
                        <td className="text-surface-600">{est.unit}</td>
                        <td className="text-right font-mono tabular-nums">{formatKES(est.unit_cost_kes)}</td>
                        <td className="text-right font-mono tabular-nums font-semibold text-surface-900">
                          {formatKES(est.total_cost_kes)}
                        </td>
                        <td className="text-surface-600">{est.supplier || '—'}</td>
                        <td className="text-right whitespace-nowrap space-x-3">
                          <button type="button" className="text-primary-600 hover:text-primary-800 text-xs font-medium" onClick={() => openEdit(est)}>
                            Edit
                          </button>
                          <button type="button" className="text-red-600 hover:text-red-700 text-xs font-medium" onClick={() => setDeleteTarget(est)}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl border border-surface-200 text-center py-16">
          <p className="text-sm text-surface-500">Select a project to view cost estimates.</p>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-lg">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-lg font-bold text-surface-900">{editingItem ? 'Edit Cost Item' : 'Add Cost Item'}</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="label">Category</label>
                <select className="select-field text-sm" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{capitalizeFirst(c)}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Item Description</label>
                <input className="input-field text-sm" required value={form.item} onChange={e => setForm(f => ({ ...f, item: e.target.value }))} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label">Quantity</label>
                  <input type="number" step="0.1" min="0" className="input-field text-sm font-mono tabular-nums" required value={form.quantity || ''} onChange={e => setForm(f => ({ ...f, quantity: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Unit</label>
                  <input className="input-field text-sm" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Unit Cost (KES)</label>
                  <input type="number" min="0" className="input-field text-sm font-mono tabular-nums" required value={form.unit_cost_kes || ''} onChange={e => setForm(f => ({ ...f, unit_cost_kes: parseFloat(e.target.value) || 0 }))} />
                </div>
              </div>
              <div className="text-xs text-surface-600 font-mono tabular-nums">
                Line total: <strong className="text-surface-900">{formatKES((form.quantity || 0) * (form.unit_cost_kes || 0))}</strong>
              </div>
              <div>
                <label className="label">Supplier</label>
                <input className="input-field text-sm" value={form.supplier} onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))} />
              </div>
              <div>
                <label className="label">Notes</label>
                <textarea className="input-field text-sm" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary text-sm" onClick={() => { setShowForm(false); setEditingItem(null); }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-sm" disabled={submitting}>
                  {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Cost Item"
        description={`Remove "${deleteTarget?.item}" from this project's Bill of Quantities?`}
        confirmLabel="Delete Item"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
