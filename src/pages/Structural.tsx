import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

interface StructuralSuggestion {
  id: string;
  project_id: string;
  category: string;
  title: string;
  description: string;
  priority: string;
  estimated_cost_impact_kes: number;
  building_code_reference: string;
}

interface Analysis {
  project_id: string;
  county_info: { county: string; soil: string; seismic_zone: string; wind_speed: number; rainfall_mm: number };
  structural_requirements: {
    element: string;
    requirement: string;
    code_reference: string;
    estimated_cost_kes: number;
  }[];
  risk_assessment: {
    foundation_risk: string;
    flood_risk: string;
    seismic_risk: string;
    wind_risk: string;
  };
}

interface Project {
  id: string;
  name: string;
  county: string;
  num_floors: number;
  total_area_sqm: number;
}

const EMPTY_NOTE = {
  category: 'Foundation',
  title: '',
  description: '',
  priority: 'medium',
  estimated_cost_impact_kes: 0,
  building_code_reference: 'KS 1209:2020',
};

export default function Structural() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [suggestions, setSuggestions] = useState<StructuralSuggestion[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY_NOTE);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StructuralSuggestion | null>(null);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api.projects.list().then(p => {
      const list = p as Project[];
      setProjects(list);
      const qp = searchParams.get('project');
      if (qp && list.some(item => item.id === qp)) {
        setSelectedProject(qp);
      } else if (list.length > 0) {
        setSelectedProject(list[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    try {
      const saved = localStorage.getItem(`structural-checks:${selectedProject}`);
      setCheckedIds(saved ? JSON.parse(saved) : {});
    } catch {
      setCheckedIds({});
    }
    setLoading(true);
    Promise.all([
      api.structural.list(selectedProject),
      api.structural.analyze(selectedProject),
    ])
      .then(([s, a]) => {
        setSuggestions(s as StructuralSuggestion[]);
        setAnalysis(a as Analysis);
      })
      .catch(() => notify('Failed to load structural analysis', 'error'))
      .finally(() => setLoading(false));
  }, [selectedProject, notify]);

  const handleProjectChange = (pid: string) => {
    setSelectedProject(pid);
    const next = new URLSearchParams(searchParams);
    if (pid) next.set('project', pid);
    else next.delete('project');
    setSearchParams(next, { replace: true });
  };

  const toggleChecked = (id: string) => {
    const next = { ...checkedIds, [id]: !checkedIds[id] };
    setCheckedIds(next);
    try {
      localStorage.setItem(`structural-checks:${selectedProject}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSaving(true);
    try {
      await api.structural.create(selectedProject, form);
      const refreshed = (await api.structural.list(selectedProject)) as StructuralSuggestion[];
      setSuggestions(refreshed);
      setShowAdd(false);
      setForm(EMPTY_NOTE);
      notify('Structural engineering note added');
    } catch {
      notify('Failed to add structural note', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.structural.delete(deleteTarget.id);
      setSuggestions(prev => prev.filter(item => item.id !== deleteTarget.id));
      notify('Removed structural note');
    } catch {
      notify('Failed to delete structural note', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const completedCount = suggestions.filter(s => checkedIds[s.id]).length;

  const getRiskTextClass = (risk: string) => {
    if (risk === 'high') return 'text-red-700';
    if (risk === 'moderate' || risk === 'low-moderate') return 'text-amber-700';
    return 'text-green-700';
  };

  const getPriorityTextClass = (priority: string) => {
    if (priority === 'critical') return 'text-red-700';
    if (priority === 'high') return 'text-orange-700';
    if (priority === 'medium') return 'text-amber-700';
    return 'text-green-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Structural Analysis</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Illustrative county geotechnical profiles, sample code references, and demo engineering notes.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary text-sm self-start sm:self-auto whitespace-nowrap shrink-0"
          disabled={!selectedProject}
          onClick={() => setShowAdd(true)}
        >
          Add Engineering Note
        </button>
      </div>

      <select
        className="select-field text-sm sm:w-80"
        value={selectedProject}
        onChange={e => handleProjectChange(e.target.value)}
      >
        <option value="">Select a project</option>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name} ({p.county})</option>)}
      </select>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-32 bg-surface-200 rounded-xl animate-pulse" />)}
        </div>
      ) : analysis ? (
        <>
          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h2 className="text-base font-semibold text-surface-900 mb-4">
              County Profile: {analysis.county_info.county}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-surface-500">Soil Type</div>
                <div className="font-semibold text-surface-900 mt-0.5">{analysis.county_info.soil}</div>
              </div>
              <div>
                <div className="text-xs text-surface-500">Seismic Zone</div>
                <div className="font-semibold font-mono text-surface-900 mt-0.5">Zone {analysis.county_info.seismic_zone}</div>
              </div>
              <div>
                <div className="text-xs text-surface-500">Design Wind Speed</div>
                <div className="font-semibold font-mono tabular-nums text-surface-900 mt-0.5">{analysis.county_info.wind_speed} km/h</div>
              </div>
              <div>
                <div className="text-xs text-surface-500">Annual Rainfall</div>
                <div className="font-semibold font-mono tabular-nums text-surface-900 mt-0.5">{analysis.county_info.rainfall_mm} mm</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(analysis.risk_assessment).map(([key, value]) => (
              <div key={key} className="bg-white rounded-xl border border-surface-200 p-4">
                <div className="text-xs font-medium text-surface-500">{capitalizeFirst(key)}</div>
                <div className={`text-lg font-bold mt-1 capitalize ${getRiskTextClass(value)}`}>{value}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h2 className="text-base font-semibold text-surface-900 mb-4">
              Structural Requirements (Kenya Standards)
            </h2>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Element</th>
                    <th>Engineering Requirement</th>
                    <th>Code</th>
                    <th className="text-right">Estimated Allowance</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.structural_requirements.map((req, i) => (
                    <tr key={i}>
                      <td className="font-semibold text-surface-900 whitespace-nowrap">{req.element}</td>
                      <td className="text-surface-600">{req.requirement}</td>
                      <td className="font-mono text-xs text-surface-700 whitespace-nowrap">{req.code_reference}</td>
                      <td className="text-right font-mono tabular-nums font-medium text-surface-900 whitespace-nowrap">
                        {formatKES(req.estimated_cost_kes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-surface-900">
                Illustrative Checklist & Notes ({completedCount}/{suggestions.length} marked)
              </h2>
            </div>

            {suggestions.length === 0 ? (
              <p className="text-sm text-surface-500 py-4">No structural suggestions logged yet.</p>
            ) : (
              <div className="divide-y divide-surface-100">
                {suggestions.map(s => {
                  const checked = Boolean(checkedIds[s.id]);
                  return (
                    <div key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <label className="flex items-start gap-3 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChecked(s.id)}
                          className="mt-1 rounded border-surface-300 text-primary-600 focus:ring-primary-500"
                        />
                        <div className={checked ? 'opacity-60' : ''}>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-surface-500">
                            <span className="font-semibold text-surface-900 text-sm">{s.title}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold capitalize ${getPriorityTextClass(s.priority)}`}>
                              {s.priority} priority
                            </span>
                            {s.building_code_reference && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{s.building_code_reference}</span>
                              </>
                            )}
                          </div>
                          <p className="text-sm text-surface-600 mt-1">{s.description}</p>
                        </div>
                      </label>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-right">
                          <div className="text-xs text-surface-400">Cost impact</div>
                          <div className="font-mono tabular-nums text-sm font-semibold text-surface-900">
                            {formatKES(s.estimated_cost_impact_kes)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          className="text-xs text-red-600 hover:text-red-700 font-medium"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl border border-surface-200 text-center py-16">
          <p className="text-sm text-surface-500">Select a project for structural analysis.</p>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-lg">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-lg font-bold text-surface-900">Add Structural Note</h2>
            </div>
            <form onSubmit={handleAddNote} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select className="select-field text-sm" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    {['Foundation', 'Structural Frame', 'Seismic', 'Drainage', 'Wind', 'Retaining Wall', 'Roofing'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Priority</label>
                  <select className="select-field text-sm" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Title</label>
                <input className="input-field text-sm" required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g., Soil Bearing Test Required" />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input-field text-sm" rows={3} required value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Engineering detail or remediation requirement..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Cost Impact (KES)</label>
                  <input type="number" min="0" className="input-field text-sm font-mono tabular-nums" value={form.estimated_cost_impact_kes || ''} onChange={e => setForm(f => ({ ...f, estimated_cost_impact_kes: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Code Reference</label>
                  <input className="input-field text-sm font-mono" value={form.building_code_reference} onChange={e => setForm(f => ({ ...f, building_code_reference: e.target.value }))} placeholder="KS 1209:2020" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary text-sm" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn-primary text-sm" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Engineering Note"
        description={`Delete "${deleteTarget?.title}" from this project's structural checklist?`}
        confirmLabel="Remove Note"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
