import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst, downloadCsv } from '../utils/formatters';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

interface Project {
  id: string;
  name: string;
  description: string;
  project_type: string;
  status: string;
  location: string;
  county: string;
  total_area_sqm: number;
  num_floors: number;
  num_bedrooms: number;
  num_bathrooms: number;
  budget_kes: number;
  estimated_cost_kes: number;
  energy_rating: string;
  created_at: string;
  updated_at: string;
}

const PROJECT_TYPES = ['residential', 'commercial', 'industrial', 'institutional', 'mixed_use'];
const STATUSES = ['draft', 'in_progress', 'review', 'approved', 'construction', 'completed'];
const COUNTIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu', 'Uasin Gishu', 'Kilifi', 'Machakos', 'Meru', 'Nyeri', 'Narok', 'Embu', 'Kakamega', 'Bungoma', 'Laikipia'];

const emptyForm = {
  name: '',
  description: '',
  project_type: 'residential',
  status: 'draft',
  location: '',
  county: 'Nairobi',
  total_area_sqm: 180,
  num_floors: 1,
  num_bedrooms: 3,
  num_bathrooms: 2,
  budget_kes: 0,
  estimated_cost_kes: 0,
  energy_rating: 'C',
};

export default function Projects() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [filter, setFilter] = useState({ status: '', type: '', search: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const loadProjects = () => {
    setLoading(true);
    api.projects
      .list()
      .then(p => setProjects(p as Project[]))
      .catch(() => setError('Failed to load projects'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const county = searchParams.get('county') || 'Nairobi';
      const area = Number(searchParams.get('area')) || 180;
      const type = searchParams.get('type') || 'residential';
      setEditingProject(null);
      setForm({ ...emptyForm, county, total_area_sqm: area, project_type: PROJECT_TYPES.includes(type) ? type : 'residential' });
      setShowForm(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      next.delete('county');
      next.delete('area');
      next.delete('type');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filteredProjects = projects.filter(p => {
    if (filter.status && p.status !== filter.status) return false;
    if (filter.type && p.project_type !== filter.type) return false;
    if (filter.search.trim()) {
      const q = filter.search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.county.toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (editingProject) {
        await api.projects.update(editingProject.id, form);
        notify('Project updated');
      } else {
        await api.projects.create(form);
        notify('Project created with starter floor plans, cost items & KS code checks');
      }
      setShowForm(false);
      setEditingProject(null);
      setForm(emptyForm);
      loadProjects();
    } catch {
      setError(`Failed to ${editingProject ? 'update' : 'create'} project. Please try again.`);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.projects.delete(deleteTarget.id);
      notify(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      loadProjects();
    } catch {
      setError('Failed to delete project');
      setDeleteTarget(null);
    }
  };

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setForm({
      name: project.name,
      description: project.description,
      project_type: project.project_type,
      status: project.status,
      location: project.location,
      county: project.county,
      total_area_sqm: project.total_area_sqm,
      num_floors: project.num_floors,
      num_bedrooms: project.num_bedrooms,
      num_bathrooms: project.num_bathrooms,
      budget_kes: project.budget_kes,
      estimated_cost_kes: project.estimated_cost_kes,
      energy_rating: project.energy_rating,
    });
    setShowForm(true);
  };

  const handleExport = () => {
    downloadCsv(
      'architect-ai-projects.csv',
      ['Name', 'Type', 'Status', 'County', 'Location', 'Area (m²)', 'Floors', 'Budget (KES)', 'Estimated Cost (KES)', 'Energy Rating'],
      filteredProjects.map(p => [
        p.name,
        p.project_type,
        p.status,
        p.county,
        p.location,
        p.total_area_sqm,
        p.num_floors,
        p.budget_kes,
        p.estimated_cost_kes,
        p.energy_rating,
      ])
    );
    notify('Projects exported as CSV');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Projects</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Create, filter, and launch cost estimates, floor plans, structural checks, and solar analysis.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            className="btn-secondary text-sm whitespace-nowrap shrink-0"
            onClick={handleExport}
            disabled={filteredProjects.length === 0}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="btn-primary text-sm whitespace-nowrap shrink-0"
            onClick={() => {
              setEditingProject(null);
              setForm(emptyForm);
              setShowForm(true);
            }}
          >
            New Project
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
          <span>{error}</span>
          <button type="button" className="font-medium underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <input
            className="input-field text-sm sm:w-72"
            placeholder="Search by project, county, or location..."
            value={filter.search}
            onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
          />
          <select
            className="select-field text-sm sm:w-48"
            value={filter.type}
            onChange={e => setFilter(f => ({ ...f, type: e.target.value }))}
          >
            <option value="">All Types</option>
            {PROJECT_TYPES.map(t => <option key={t} value={t}>{capitalizeFirst(t)}</option>)}
          </select>
          <span className="text-xs text-surface-500 font-mono tabular-nums">
            {filteredProjects.length} of {projects.length} shown
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-100 rounded-lg w-fit">
          {['', ...STATUSES].map(status => (
            <button
              key={status || 'all'}
              type="button"
              onClick={() => setFilter(f => ({ ...f, status }))}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter.status === status
                  ? 'bg-white text-surface-900 shadow-sm'
                  : 'text-surface-600 hover:text-surface-900'
              }`}
            >
              {status ? capitalizeFirst(status) : 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-64 rounded-xl bg-surface-200 animate-pulse" />)}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-white rounded-xl border border-surface-200 text-center py-14 px-6">
          <h3 className="text-base font-semibold text-surface-900">No matching projects</h3>
          <p className="text-sm text-surface-500 mt-1 mb-5">
            Adjust your filters or create a new construction project.
          </p>
          <button
            type="button"
            className="btn-primary text-sm"
            onClick={() => {
              setEditingProject(null);
              setForm(emptyForm);
              setShowForm(true);
            }}
          >
            New Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProjects.map(project => {
            const overBudget = project.budget_kes > 0 && project.estimated_cost_kes > project.budget_kes;
            return (
              <div
                key={project.id}
                className="bg-white rounded-xl border border-surface-200 p-5 flex flex-col justify-between hover:border-primary-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-surface-500 mb-1.5">
                    <span>
                      {capitalizeFirst(project.project_type)} · {project.county}
                    </span>
                    <span className={`font-semibold ${getStatusTextClass(project.status)}`}>
                      {capitalizeFirst(project.status)}
                    </span>
                  </div>
                  <h3 className="font-semibold text-surface-900 text-base leading-snug">{project.name}</h3>
                  <p className="text-sm text-surface-500 mt-1.5 line-clamp-2">
                    {project.description || `Located in ${project.location || project.county}.`}
                  </p>

                  <div className="grid grid-cols-4 gap-2 text-xs mt-4 py-3 border-y border-surface-100">
                    <div>
                      <div className="text-surface-400">Area</div>
                      <div className="font-mono tabular-nums font-semibold text-surface-800 mt-0.5">
                        {project.total_area_sqm.toLocaleString()}m²
                      </div>
                    </div>
                    <div>
                      <div className="text-surface-400">Floors</div>
                      <div className="font-mono tabular-nums font-semibold text-surface-800 mt-0.5">{project.num_floors}</div>
                    </div>
                    <div>
                      <div className="text-surface-400">Beds</div>
                      <div className="font-mono tabular-nums font-semibold text-surface-800 mt-0.5">{project.num_bedrooms}</div>
                    </div>
                    <div>
                      <div className="text-surface-400">Energy</div>
                      <div className="font-mono font-semibold text-surface-800 mt-0.5">{project.energy_rating}</div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="text-xs text-surface-500">Estimated Cost</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-surface-900">
                        {formatKES(project.estimated_cost_kes)}
                      </div>
                    </div>
                    {project.budget_kes > 0 && (
                      <div className="text-right">
                        <div className="text-xs text-surface-500">Budget</div>
                        <div className={`text-sm font-mono tabular-nums font-semibold ${overBudget ? 'text-red-600' : 'text-green-700'}`}>
                          {formatKES(project.budget_kes)}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quick links to project tools */}
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <Link to={`/floor-plans?project=${project.id}`} className="py-1.5 rounded-md bg-surface-50 hover:bg-surface-100 text-xs font-medium text-surface-700">
                      Plans
                    </Link>
                    <Link to={`/cost-estimator?project=${project.id}`} className="py-1.5 rounded-md bg-surface-50 hover:bg-surface-100 text-xs font-medium text-surface-700">
                      Costs
                    </Link>
                    <Link to={`/structural?project=${project.id}`} className="py-1.5 rounded-md bg-surface-50 hover:bg-surface-100 text-xs font-medium text-surface-700">
                      Code
                    </Link>
                    <Link to={`/energy?project=${project.id}`} className="py-1.5 rounded-md bg-surface-50 hover:bg-surface-100 text-xs font-medium text-surface-700">
                      Solar
                    </Link>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-surface-100">
                    <button type="button" className="btn-secondary text-xs flex-1 py-1.5" onClick={() => handleEdit(project)}>
                      Edit
                    </button>
                    <button type="button" className="btn-danger text-xs py-1.5 px-3" onClick={() => setDeleteTarget(project)}>
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-lg font-bold text-surface-900">{editingProject ? 'Edit Project' : 'New Project'}</h2>
              {!editingProject && (
                <p className="text-xs text-surface-500 mt-1">
                  Starter floor plans, Kenyan market cost estimates, and KS structural checks will be generated automatically.
                </p>
              )}
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="label">Project Name</label>
                  <input className="input-field text-sm" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g., Modern Villa in Runda" />
                </div>
                <div>
                  <label className="label">Project Type</label>
                  <select className="select-field text-sm" value={form.project_type} onChange={e => setForm(f => ({ ...f, project_type: e.target.value }))}>
                    {PROJECT_TYPES.map(t => <option key={t} value={t}>{capitalizeFirst(t)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="select-field text-sm" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                    {STATUSES.map(s => <option key={s} value={s}>{capitalizeFirst(s)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">County</label>
                  <select className="select-field text-sm" required value={form.county} onChange={e => setForm(f => ({ ...f, county: e.target.value }))}>
                    {COUNTIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Location / Estate</label>
                  <input className="input-field text-sm" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="e.g., Westlands" />
                </div>
                <div>
                  <label className="label">Total Area (m²)</label>
                  <input type="number" min={1} className="input-field text-sm font-mono tabular-nums" value={form.total_area_sqm || ''} onChange={e => setForm(f => ({ ...f, total_area_sqm: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Number of Floors</label>
                  <input type="number" min={1} max={30} className="input-field text-sm font-mono tabular-nums" value={form.num_floors} onChange={e => setForm(f => ({ ...f, num_floors: parseInt(e.target.value, 10) || 1 }))} />
                </div>
                <div>
                  <label className="label">Bedrooms</label>
                  <input type="number" min={0} className="input-field text-sm font-mono tabular-nums" value={form.num_bedrooms} onChange={e => setForm(f => ({ ...f, num_bedrooms: parseInt(e.target.value, 10) || 0 }))} />
                </div>
                <div>
                  <label className="label">Bathrooms</label>
                  <input type="number" min={1} className="input-field text-sm font-mono tabular-nums" value={form.num_bathrooms} onChange={e => setForm(f => ({ ...f, num_bathrooms: parseInt(e.target.value, 10) || 1 }))} />
                </div>
                <div>
                  <label className="label">Target Budget (KES)</label>
                  <input type="number" min={0} className="input-field text-sm font-mono tabular-nums" value={form.budget_kes || ''} onChange={e => setForm(f => ({ ...f, budget_kes: parseFloat(e.target.value) || 0 }))} placeholder="Optional" />
                </div>
                <div>
                  <label className="label">Energy Rating</label>
                  <select className="select-field text-sm" value={form.energy_rating} onChange={e => setForm(f => ({ ...f, energy_rating: e.target.value }))}>
                    {['A+', 'A', 'B', 'C', 'D', 'E'].map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Description</label>
                  <textarea className="input-field text-sm" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Describe the architectural scope..." />
                </div>
              </div>

              {/* Automatic Live Preview */}
              <div className="rounded-lg border border-surface-200 bg-surface-50 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-surface-500">Projected Cost</div>
                  <div className="font-mono tabular-nums font-bold text-surface-900 mt-0.5">
                    {formatKES(estimatePreview(form.county, form.total_area_sqm, form.project_type, form.num_floors))}
                  </div>
                </div>
                <div>
                  <div className="text-surface-500">Floors Generated</div>
                  <div className="font-mono tabular-nums font-semibold text-surface-900 mt-0.5">
                    {Math.min(Math.max(form.num_floors, 1), 8)} auto-plans
                  </div>
                </div>
                <div>
                  <div className="text-surface-500">County Rate</div>
                  <div className="font-mono tabular-nums font-semibold text-surface-900 mt-0.5">
                    {formatKES(getCountyRate(form.county))}/m²
                  </div>
                </div>
                <div>
                  <div className="text-surface-500">Energy & Code</div>
                  <div className="font-semibold text-primary-700 mt-0.5">
                    Auto-scored on save
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary text-sm" onClick={() => { setShowForm(false); setEditingProject(null); }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-sm" disabled={submitting}>
                  {submitting ? 'Saving & Analyzing...' : editingProject ? 'Save & Re-analyze' : 'Create & Auto-Analyze'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={`Delete "${deleteTarget?.name}" along with its floor plans, cost estimates, and structural suggestions? This cannot be undone.`}
        confirmLabel="Delete Project"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

const COUNTY_RATE_MAP: Record<string, number> = {
  Nairobi: 28000, Mombasa: 25000, Kisumu: 20000, Nakuru: 22000, Kiambu: 26000,
  'Uasin Gishu': 19000, Kilifi: 18000, Machakos: 21000, Meru: 20000, Nyeri: 23000,
  Narok: 17000, Embu: 19000, Kakamega: 17500, Bungoma: 16000, Laikipia: 18000,
};

function getCountyRate(county: string): number {
  return COUNTY_RATE_MAP[county] || 22000;
}

function estimatePreview(county: string, area: number, type: string, floors: number): number {
  const mult: Record<string, number> = { residential: 1, mixed_use: 1.18, commercial: 1.35, institutional: 1.28, industrial: 0.85 };
  const floorMult = 1 + Math.min(Math.max(floors, 1) - 1, 10) * 0.04;
  return Math.round(getCountyRate(county) * Math.max(area, 20) * (mult[type] || 1) * floorMult);
}

function getStatusTextClass(status: string): string {
  if (status === 'approved' || status === 'completed') return 'text-green-700';
  if (status === 'construction' || status === 'in_progress') return 'text-primary-700';
  if (status === 'review') return 'text-amber-700';
  return 'text-surface-500';
}
