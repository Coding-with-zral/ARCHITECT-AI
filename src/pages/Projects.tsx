import { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { formatKES, getStatusColor, getProjectTypeIcon } from '../utils/formatters';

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

export default function Projects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [filter, setFilter] = useState({ status: '', type: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emptyForm: Omit<Project, 'id' | 'created_at' | 'updated_at'> = {
    name: '', description: '', project_type: 'residential', status: 'draft',
    location: '', county: 'Nairobi', total_area_sqm: 0, num_floors: 1,
    num_bedrooms: 3, num_bathrooms: 2, budget_kes: 0, estimated_cost_kes: 0,
    energy_rating: 'C',
  };
  const [form, setForm] = useState(emptyForm);

  const loadProjects = () => {
    api.projects.list().then(p => setProjects(p as Project[]))
      .catch(err => setError('Failed to load projects'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadProjects(); }, []);

  const filteredProjects = projects.filter(p => {
    if (filter.status && p.status !== filter.status) return false;
    if (filter.type && p.project_type !== filter.type) return false;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (editingProject) {
        await api.projects.update(editingProject.id, form);
      } else {
        await api.projects.create(form);
      }
      setShowForm(false);
      setEditingProject(null);
      setForm(emptyForm);
      loadProjects();
    } catch (err) {
      setError(`Failed to ${editingProject ? 'update' : 'create'} project. Please try again.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this project?')) return;
    try {
      await api.projects.delete(id);
      loadProjects();
    } catch (err) {
      setError('Failed to delete project');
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-surface-900">Projects</h1>
          <p className="text-surface-500 mt-1">Manage your construction projects</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => { setEditingProject(null); setForm(emptyForm); setShowForm(true); }}
        >
          + New Project
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
          <button className="ml-2 font-medium" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4">
        <select className="select-field w-48" value={filter.status} onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <select className="select-field w-48" value={filter.type} onChange={e => setFilter(f => ({ ...f, type: e.target.value }))}>
          <option value="">All Types</option>
          {PROJECT_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
        </select>
        <div className="text-sm text-surface-500 flex items-center">
          {filteredProjects.length} project{filteredProjects.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => <div key={i} className="card h-64 animate-pulse bg-surface-100" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map(project => (
            <div key={project.id} className="card-hover">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{getProjectTypeIcon(project.project_type)}</span>
                  <div>
                    <h3 className="font-semibold text-surface-900">{project.name}</h3>
                    <p className="text-xs text-surface-400">{project.county}, Kenya</p>
                  </div>
                </div>
                <span className={`badge ${getStatusColor(project.status)}`}>
                  {project.status.replace(/_/g, ' ')}
                </span>
              </div>

              <p className="text-sm text-surface-500 mb-4 line-clamp-2">{project.description || 'No description'}</p>

              <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                <div className="bg-surface-50 rounded-lg p-2">
                  <div className="text-xs text-surface-400">Area</div>
                  <div className="font-medium">{project.total_area_sqm.toLocaleString()} m²</div>
                </div>
                <div className="bg-surface-50 rounded-lg p-2">
                  <div className="text-xs text-surface-400">Floors</div>
                  <div className="font-medium">{project.num_floors}</div>
                </div>
                <div className="bg-surface-50 rounded-lg p-2">
                  <div className="text-xs text-surface-400">Bedrooms</div>
                  <div className="font-medium">{project.num_bedrooms}</div>
                </div>
                <div className="bg-surface-50 rounded-lg p-2">
                  <div className="text-xs text-surface-400">Energy</div>
                  <div className="font-medium">{project.energy_rating}</div>
                </div>
              </div>

              <div className="border-t border-surface-100 pt-3">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-xs text-surface-400">Estimated Cost</div>
                    <div className="text-lg font-bold text-primary-600">{formatKES(project.estimated_cost_kes)}</div>
                  </div>
                  {project.budget_kes > 0 && (
                    <div className="text-right">
                      <div className="text-xs text-surface-400">Budget</div>
                      <div className={`font-medium ${project.estimated_cost_kes > project.budget_kes ? 'text-red-500' : 'text-green-600'}`}>
                        {formatKES(project.budget_kes)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button className="btn-secondary text-xs flex-1" onClick={() => handleEdit(project)}>Edit</button>
                  <button className="btn-danger text-xs" onClick={() => handleDelete(project.id)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-xl font-bold">{editingProject ? 'Edit Project' : 'New Project'}</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">Project Name *</label>
                  <input className="input-field" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g., Modern Villa in Runda" />
                </div>
                <div>
                  <label className="label">Project Type</label>
                  <select className="select-field" value={form.project_type} onChange={e => setForm(f => ({ ...f, project_type: e.target.value }))}>
                    {PROJECT_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="select-field" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                    {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">County *</label>
                  <select className="select-field" required value={form.county} onChange={e => setForm(f => ({ ...f, county: e.target.value }))}>
                    {COUNTIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Location/Area</label>
                  <input className="input-field" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="e.g., Westlands" />
                </div>
                <div>
                  <label className="label">Total Area (m²)</label>
                  <input type="number" className="input-field" value={form.total_area_sqm || ''} onChange={e => setForm(f => ({ ...f, total_area_sqm: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Number of Floors</label>
                  <input type="number" className="input-field" value={form.num_floors} onChange={e => setForm(f => ({ ...f, num_floors: parseInt(e.target.value) || 1 }))} />
                </div>
                <div>
                  <label className="label">Bedrooms</label>
                  <input type="number" className="input-field" value={form.num_bedrooms} onChange={e => setForm(f => ({ ...f, num_bedrooms: parseInt(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Bathrooms</label>
                  <input type="number" className="input-field" value={form.num_bathrooms} onChange={e => setForm(f => ({ ...f, num_bathrooms: parseInt(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Budget (KES)</label>
                  <input type="number" className="input-field" value={form.budget_kes || ''} onChange={e => setForm(f => ({ ...f, budget_kes: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Energy Rating</label>
                  <select className="select-field" value={form.energy_rating} onChange={e => setForm(f => ({ ...f, energy_rating: e.target.value }))}>
                    {['A+', 'A', 'B', 'C', 'D', 'E'].map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">Description</label>
                  <textarea className="input-field" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Describe the project..." />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setEditingProject(null); }}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : (editingProject ? 'Update Project' : 'Create Project')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
