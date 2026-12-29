import { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';
import { useToast } from '../components/Toast';

interface Material {
  id: string;
  name: string;
  category: string;
  unit: string;
  unit_price_kes: number;
  supplier: string;
  location: string;
  in_stock: number | boolean;
  eco_friendly: number | boolean;
  thermal_rating: number;
  durability_years: number;
  description: string;
}

interface Optimization {
  estimate_id?: string;
  category?: string;
  quantity?: number;
  current_item: string;
  current_cost: number;
  cheaper_alternative: { name: string; unit_price: number; supplier: string; potential_savings: number; unit?: string } | null;
  eco_alternative: { name: string; unit_price: number; thermal_rating: number; supplier: string } | null;
}

const EMPTY_MATERIAL = {
  name: '',
  category: 'cement',
  unit: 'bag',
  unit_price_kes: 0,
  supplier: '',
  location: 'Nairobi',
  in_stock: true,
  eco_friendly: false,
  thermal_rating: 3,
  durability_years: 25,
  description: '',
};

const CATEGORY_TO_COST: Record<string, string> = {
  cement: 'foundation',
  steel: 'foundation',
  blocks: 'walls',
  timber: 'finishing',
  roofing: 'roofing',
  finishing: 'finishing',
  plumbing: 'plumbing',
  electrical: 'electrical',
  energy: 'electrical',
  insulation: 'roofing',
  fixtures: 'plumbing',
};

export default function Materials() {
  const { notify } = useToast();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ category: '', search: '', eco: false, inStock: false });
  const [activeTab, setActiveTab] = useState<'catalog' | 'optimizer'>('catalog');
  const [selectedProject, setSelectedProject] = useState('');
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [optimizations, setOptimizations] = useState<{ optimizations: Optimization[]; total_potential_savings_kes: number; recommendations: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  // Add custom material modal
  const [showAddMaterial, setShowAddMaterial] = useState(false);
  const [newMat, setNewMat] = useState(EMPTY_MATERIAL);
  const [savingMat, setSavingMat] = useState(false);

  // Quick add material to project estimate modal
  const [estimateTarget, setEstimateTarget] = useState<Material | null>(null);
  const [estimateQty, setEstimateQty] = useState(10);
  const [addingEstimate, setAddingEstimate] = useState(false);

  useEffect(() => {
    Promise.all([
      api.materials.list(),
      api.materials.categories(),
      api.projects.list(),
    ])
      .then(([m, c, p]) => {
        setMaterials(m as Material[]);
        setCategories(c);
        const projList = p as { id: string; name: string }[];
        setProjects(projList);
        if (projList.length > 0) setSelectedProject(projList[0].id);
      })
      .catch(() => setError('Failed to load materials'))
      .finally(() => setLoading(false));
  }, []);

  const loadFiltered = () => {
    api.materials
      .list({
        category: filter.category || undefined,
        search: filter.search || undefined,
        eco: filter.eco || undefined,
        in_stock: filter.inStock || undefined,
      })
      .then(m => setMaterials(m as Material[]))
      .catch(() => {});
  };

  useEffect(() => {
    if (!loading) loadFiltered();
  }, [filter]);

  const handleOptimize = async (pid = selectedProject) => {
    if (!pid) return;
    setOptimizing(true);
    setError(null);
    try {
      const result = await api.materials.optimize(pid);
      setOptimizations(result as { optimizations: Optimization[]; total_potential_savings_kes: number; recommendations: string[] });
    } catch {
      setError('Failed to run optimization analysis');
    } finally {
      setOptimizing(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'optimizer' && selectedProject) {
      handleOptimize(selectedProject);
    }
  }, [activeTab, selectedProject]);

  const handleApplyAlternative = async (opt: Optimization) => {
    if (!opt.estimate_id || !opt.cheaper_alternative) return;
    try {
      await api.costs.update(opt.estimate_id, {
        item: opt.cheaper_alternative.name,
        unit_cost_kes: opt.cheaper_alternative.unit_price,
        supplier: opt.cheaper_alternative.supplier,
        quantity: opt.quantity,
      });
      notify(`Applied ${opt.cheaper_alternative.name} to BOQ`);
      handleOptimize(selectedProject);
    } catch {
      notify('Failed to apply alternative to BOQ', 'error');
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMat(true);
    try {
      await api.materials.create(newMat);
      const [m, c] = await Promise.all([
        api.materials.list({
          category: filter.category || undefined,
          search: filter.search || undefined,
          eco: filter.eco || undefined,
          in_stock: filter.inStock || undefined,
        }),
        api.materials.categories(),
      ]);
      setMaterials(m as Material[]);
      setCategories(c);
      setShowAddMaterial(false);
      setNewMat(EMPTY_MATERIAL);
      notify(`Added "${newMat.name}" to catalog`);
    } catch {
      notify('Failed to add material', 'error');
    } finally {
      setSavingMat(false);
    }
  };

  const handleAddToEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estimateTarget || !selectedProject) return;
    setAddingEstimate(true);
    try {
      await api.costs.create(selectedProject, {
        category: CATEGORY_TO_COST[estimateTarget.category] || 'finishing',
        item: estimateTarget.name,
        quantity: Math.max(1, estimateQty),
        unit: estimateTarget.unit,
        unit_cost_kes: estimateTarget.unit_price_kes,
        supplier: estimateTarget.supplier,
        notes: `Added from catalog (${estimateTarget.location})`,
      });
      notify(`Added ${estimateQty} ${estimateTarget.unit} of ${estimateTarget.name} to BOQ`);
      setEstimateTarget(null);
      setEstimateQty(10);
    } catch {
      notify('Failed to add material to project estimate', 'error');
    } finally {
      setAddingEstimate(false);
    }
  };

  const groupedMaterials = materials.reduce((acc, m) => {
    if (!acc[m.category]) acc[m.category] = [];
    acc[m.category].push(m);
    return acc;
  }, {} as Record<string, Material[]>);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Materials</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Kenyan supplier pricing catalog, eco-friendly filtering, and one-click BOQ additions.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary text-sm self-start sm:self-auto whitespace-nowrap shrink-0"
          onClick={() => setShowAddMaterial(true)}
        >
          Add Material
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
          <span>{error}</span>
          <button type="button" className="font-medium underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-surface-100 rounded-lg w-fit">
        <button
          type="button"
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'catalog' ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-600 hover:text-surface-900'
          }`}
          onClick={() => setActiveTab('catalog')}
        >
          Material Catalog
        </button>
        <button
          type="button"
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'optimizer' ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-600 hover:text-surface-900'
          }`}
          onClick={() => setActiveTab('optimizer')}
        >
          Cost Optimizer
        </button>
      </div>

      {activeTab === 'catalog' ? (
        <>
          <div className="flex flex-wrap gap-3 items-center">
            <select
              className="select-field text-sm sm:w-48"
              value={filter.category}
              onChange={e => setFilter(f => ({ ...f, category: e.target.value }))}
            >
              <option value="">All Categories</option>
              {categories.map(c => <option key={c} value={c}>{capitalizeFirst(c)}</option>)}
            </select>
            <input
              className="input-field text-sm sm:w-64"
              placeholder="Search material, supplier, city..."
              value={filter.search}
              onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
            />
            <label className="flex items-center gap-2 text-sm text-surface-700 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={filter.eco}
                onChange={e => setFilter(f => ({ ...f, eco: e.target.checked }))}
                className="rounded border-surface-300 text-primary-600 focus:ring-primary-500"
              />
              <span>Eco-friendly</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-surface-700 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={filter.inStock}
                onChange={e => setFilter(f => ({ ...f, inStock: e.target.checked }))}
                className="rounded border-surface-300 text-primary-600 focus:ring-primary-500"
              />
              <span>In stock only</span>
            </label>
            <span className="text-xs text-surface-500 font-mono tabular-nums">{materials.length} items</span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-xl bg-surface-200 animate-pulse" />)}
            </div>
          ) : materials.length === 0 ? (
            <div className="bg-white rounded-xl border border-surface-200 text-center py-14 text-sm text-surface-500">
              No materials match your filters.
            </div>
          ) : (
            <div className="space-y-8">
              {Object.entries(groupedMaterials).map(([category, items]) => (
                <div key={category}>
                  <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-surface-800">
                    <span>{capitalizeFirst(category)}</span>
                    <span className="text-surface-400 font-mono font-normal">{items.length}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map(m => (
                      <div key={m.id} className="bg-white rounded-xl border border-surface-200 p-4 flex flex-col justify-between">
                        <div>
                          <div className="text-xs text-surface-500 mb-1">
                            {Boolean(m.in_stock) ? 'In stock' : 'Order lead time'}
                            {Boolean(m.eco_friendly) ? ' · Eco-friendly' : ''}
                          </div>
                          <h3 className="font-semibold text-surface-900">{m.name}</h3>
                          <p className="text-xs text-surface-500 mt-1 line-clamp-2">{m.description}</p>

                          <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-surface-100 text-xs">
                            <div>
                              <div className="text-surface-400">Unit Price</div>
                              <div className="font-mono tabular-nums font-semibold text-primary-700 text-sm mt-0.5">
                                {formatKES(m.unit_price_kes)}/{m.unit}
                              </div>
                            </div>
                            <div>
                              <div className="text-surface-400">Durability</div>
                              <div className="font-mono tabular-nums font-medium text-surface-800 text-sm mt-0.5">
                                {m.durability_years} yrs
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-surface-100 space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-surface-500">
                            <span className="truncate">{m.supplier}</span>
                            <span className="shrink-0">{m.location}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1" title={`Thermal rating ${m.thermal_rating}/5`}>
                              <span className="text-xs text-surface-400 mr-1">Thermal</span>
                              {[1, 2, 3, 4, 5].map(i => (
                                <span
                                  key={i}
                                  className={`w-2.5 h-2.5 rounded-sm ${i <= m.thermal_rating ? 'bg-amber-400' : 'bg-surface-200'}`}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={projects.length === 0}
                              onClick={() => {
                                setEstimateTarget(m);
                                setEstimateQty(10);
                              }}
                              className="text-xs font-medium text-primary-600 hover:text-primary-800 disabled:opacity-40 whitespace-nowrap"
                            >
                              Add to BOQ
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h2 className="text-base font-semibold text-surface-900 mb-3">Cost Optimization Analysis</h2>
            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1">
                <label className="label">Select Project</label>
                <select className="select-field text-sm" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <button type="button" className="btn-primary text-sm whitespace-nowrap shrink-0" disabled={optimizing || !selectedProject} onClick={() => handleOptimize(selectedProject)}>
                {optimizing ? 'Analyzing...' : 'Re-run Analysis'}
              </button>
            </div>
          </div>

          {optimizations && (
            <>
              <div className="bg-white rounded-xl border border-surface-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-surface-900">Estimated Unit-Cost Savings</h2>
                  <p className="text-xs text-surface-500">Automatically compared against lower-cost catalog options</p>
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-green-700">
                  {formatKES(optimizations.total_potential_savings_kes)}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-surface-200 p-6 space-y-3">
                <h2 className="text-base font-semibold text-surface-900">Alternative Recommendations</h2>
                {optimizations.optimizations.filter(o => o.cheaper_alternative || o.eco_alternative).length === 0 ? (
                  <p className="text-sm text-surface-500">No cheaper or eco alternatives matched the current BOQ line items.</p>
                ) : (
                  <div className="divide-y divide-surface-100">
                    {optimizations.optimizations.filter(o => o.cheaper_alternative || o.eco_alternative).map((opt, i) => (
                      <div key={i} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-sm text-surface-900">{opt.current_item}</div>
                          <div className="text-xs text-surface-500 mt-0.5">
                            Current BOQ total: <span className="font-mono">{formatKES(opt.current_cost)}</span>
                            {opt.cheaper_alternative && (
                              <> · Cheaper: {opt.cheaper_alternative.name} ({formatKES(opt.cheaper_alternative.unit_price)})</>
                            )}
                          </div>
                          {opt.eco_alternative && (
                            <div className="text-xs text-green-700 mt-0.5">
                              Eco option: {opt.eco_alternative.name} ({opt.eco_alternative.supplier})
                            </div>
                          )}
                        </div>
                        {opt.cheaper_alternative && (
                          <div className="flex items-center gap-3 md:text-right shrink-0">
                            <div>
                              <div className="text-sm font-mono tabular-nums font-semibold text-green-700">
                                Save {formatKES(opt.cheaper_alternative.potential_savings)}
                              </div>
                              <div className="text-xs text-surface-500">{opt.cheaper_alternative.supplier}</div>
                            </div>
                            {opt.estimate_id && (
                              <button
                                type="button"
                                onClick={() => handleApplyAlternative(opt)}
                                className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap shrink-0"
                              >
                                Apply
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-surface-200 p-6">
                <h2 className="text-base font-semibold text-surface-900 mb-3">Kenya Procurement Tips</h2>
                <ul className="space-y-2 text-sm text-surface-600 list-disc pl-5">
                  {optimizations.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add Custom Material Modal */}
      {showAddMaterial && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-lg font-bold text-surface-900">Add Catalog Material</h2>
            </div>
            <form onSubmit={handleCreateMaterial} className="p-6 space-y-4">
              <div>
                <label className="label">Material Name</label>
                <input className="input-field text-sm" required value={newMat.name} onChange={e => setNewMat(m => ({ ...m, name: e.target.value }))} placeholder="e.g., Interlocking Stabilized Soil Block" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select className="select-field text-sm" value={newMat.category} onChange={e => setNewMat(m => ({ ...m, category: e.target.value }))}>
                    {Array.from(new Set([...categories, 'cement', 'steel', 'blocks', 'timber', 'roofing', 'finishing', 'plumbing', 'electrical', 'energy', 'insulation', 'fixtures'])).map(c => (
                      <option key={c} value={c}>{capitalizeFirst(c)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Unit</label>
                  <input className="input-field text-sm" required value={newMat.unit} onChange={e => setNewMat(m => ({ ...m, unit: e.target.value }))} placeholder="bag, piece, m2" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label">Unit Price (KES)</label>
                  <input type="number" min="1" className="input-field text-sm font-mono tabular-nums" required value={newMat.unit_price_kes || ''} onChange={e => setNewMat(m => ({ ...m, unit_price_kes: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="label">Durability (yrs)</label>
                  <input type="number" min="1" className="input-field text-sm font-mono tabular-nums" value={newMat.durability_years} onChange={e => setNewMat(m => ({ ...m, durability_years: parseInt(e.target.value, 10) || 25 }))} />
                </div>
                <div>
                  <label className="label">Thermal (1-5)</label>
                  <input type="number" min="1" max="5" className="input-field text-sm font-mono tabular-nums" value={newMat.thermal_rating} onChange={e => setNewMat(m => ({ ...m, thermal_rating: Math.min(5, Math.max(1, parseInt(e.target.value, 10) || 3)) }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Supplier</label>
                  <input className="input-field text-sm" value={newMat.supplier} onChange={e => setNewMat(m => ({ ...m, supplier: e.target.value }))} placeholder="e.g., Mombasa Cement" />
                </div>
                <div>
                  <label className="label">Location</label>
                  <input className="input-field text-sm" value={newMat.location} onChange={e => setNewMat(m => ({ ...m, location: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input-field text-sm" rows={2} value={newMat.description} onChange={e => setNewMat(m => ({ ...m, description: e.target.value }))} />
              </div>
              <div className="flex gap-6 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={newMat.in_stock} onChange={e => setNewMat(m => ({ ...m, in_stock: e.target.checked }))} />
                  <span>In stock</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={newMat.eco_friendly} onChange={e => setNewMat(m => ({ ...m, eco_friendly: e.target.checked }))} />
                  <span>Eco-friendly</span>
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary text-sm" onClick={() => setShowAddMaterial(false)}>Cancel</button>
                <button type="submit" className="btn-primary text-sm" disabled={savingMat}>
                  {savingMat ? 'Adding...' : 'Save Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add to BOQ Modal */}
      {estimateTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-lg font-bold text-surface-900">Add to Project BOQ</h2>
              <p className="text-xs text-surface-500 mt-1">{estimateTarget.name} · {formatKES(estimateTarget.unit_price_kes)}/{estimateTarget.unit}</p>
            </div>
            <form onSubmit={handleAddToEstimate} className="p-6 space-y-4">
              <div>
                <label className="label">Target Project</label>
                <select className="select-field text-sm" value={selectedProject} onChange={e => setSelectedProject(e.target.value)} required>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Quantity ({estimateTarget.unit})</label>
                <input type="number" min="1" step="0.5" className="input-field text-sm font-mono tabular-nums" value={estimateQty} onChange={e => setEstimateQty(parseFloat(e.target.value) || 1)} required />
              </div>
              <div className="text-sm text-surface-700 font-mono tabular-nums">
                Line total: <strong className="text-surface-900">{formatKES(estimateTarget.unit_price_kes * estimateQty)}</strong>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary text-sm" onClick={() => setEstimateTarget(null)}>Cancel</button>
                <button type="submit" className="btn-primary text-sm" disabled={addingEstimate}>
                  {addingEstimate ? 'Adding...' : 'Add to BOQ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
