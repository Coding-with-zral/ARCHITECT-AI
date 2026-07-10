import { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';

interface Material {
  id: string;
  name: string;
  category: string;
  unit: string;
  unit_price_kes: number;
  supplier: string;
  location: string;
  in_stock: boolean;
  eco_friendly: boolean;
  thermal_rating: number;
  durability_years: number;
  description: string;
}

interface Optimization {
  current_item: string;
  current_cost: number;
  cheaper_alternative: { name: string; unit_price: number; supplier: string; potential_savings: number } | null;
  eco_alternative: { name: string; unit_price: number; thermal_rating: number } | null;
}

export default function Materials() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ category: '', search: '' });
  const [activeTab, setActiveTab] = useState<'catalog' | 'optimizer'>('catalog');
  const [selectedProject, setSelectedProject] = useState('');
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [optimizations, setOptimizations] = useState<{ optimizations: Optimization[]; total_potential_savings_kes: number; recommendations: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  useEffect(() => {
    Promise.all([
      api.materials.list(),
      api.materials.categories(),
      api.projects.list(),
    ]).then(([m, c, p]) => {
      setMaterials(m as Material[]);
      setCategories(c);
      setProjects(p as { id: string; name: string }[]);
      if ((p as { id: string }[]).length > 0) setSelectedProject((p as { id: string }[])[0].id);
    }).catch(() => setError('Failed to load materials'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (filter.category || filter.search) {
      api.materials.list({ category: filter.category || undefined, search: filter.search || undefined })
        .then(m => setMaterials(m as Material[]))
        .catch(() => {});
    } else {
      api.materials.list().then(m => setMaterials(m as Material[])).catch(() => {});
    }
  }, [filter]);

  const handleOptimize = async () => {
    if (!selectedProject) return;
    setOptimizing(true);
    setError(null);
    try {
      const result = await api.materials.optimize(selectedProject);
      setOptimizations(result as { optimizations: Optimization[]; total_potential_savings_kes: number; recommendations: string[] });
    } catch (err) {
      setError('Failed to run optimization analysis');
    } finally {
      setOptimizing(false);
    }
  };

  const groupedMaterials = materials.reduce((acc, m) => {
    if (!acc[m.category]) acc[m.category] = [];
    acc[m.category].push(m);
    return acc;
  }, {} as Record<string, Material[]>);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-surface-900">Materials</h1>
        <p className="text-surface-500 mt-1">Kenyan construction materials catalog and optimization</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
          <button className="ml-2 font-medium" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-surface-200">
        <button
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'catalog' ? 'border-primary-500 text-primary-600' : 'border-transparent text-surface-500 hover:text-surface-700'
          }`}
          onClick={() => setActiveTab('catalog')}
        >
          Material Catalog
        </button>
        <button
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'optimizer' ? 'border-primary-500 text-primary-600' : 'border-transparent text-surface-500 hover:text-surface-700'
          }`}
          onClick={() => setActiveTab('optimizer')}
        >
          Cost Optimizer
        </button>
      </div>

      {activeTab === 'catalog' ? (
        <>
          {/* Filters */}
          <div className="flex gap-4">
            <select className="select-field w-48" value={filter.category} onChange={e => setFilter(f => ({ ...f, category: e.target.value }))}>
              <option value="">All Categories</option>
              {categories.map(c => <option key={c} value={c}>{capitalizeFirst(c)}</option>)}
            </select>
            <input
              className="input-field w-64"
              placeholder="Search materials..."
              value={filter.search}
              onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
            />
            <span className="text-sm text-surface-500 flex items-center">{materials.length} materials</span>
          </div>

          {/* Materials by Category */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => <div key={i} className="card h-48 animate-pulse bg-surface-100" />)}
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedMaterials).map(([category, items]) => (
                <div key={category}>
                  <h3 className="font-semibold text-surface-800 mb-3 capitalize flex items-center gap-2">
                    {capitalizeFirst(category)}
                    <span className="badge bg-surface-100 text-surface-500">{items.length}</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map(m => (
                      <div key={m.id} className="card-hover">
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-medium text-surface-900">{m.name}</h4>
                          <div className="flex gap-1">
                            {m.eco_friendly && <span className="badge bg-green-100 text-green-700">Eco</span>}
                            {m.in_stock ? (
                              <span className="badge bg-green-100 text-green-700">In Stock</span>
                            ) : (
                              <span className="badge bg-red-100 text-red-700">Order</span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-surface-500 mb-3">{m.description}</p>
                        <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                          <div className="bg-surface-50 rounded p-2">
                            <div className="text-xs text-surface-400">Price</div>
                            <div className="font-semibold text-primary-600">{formatKES(m.unit_price_kes)}/{m.unit}</div>
                          </div>
                          <div className="bg-surface-50 rounded p-2">
                            <div className="text-xs text-surface-400">Durability</div>
                            <div className="font-medium">{m.durability_years} years</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-surface-500">
                          <span>{m.supplier}</span>
                          <span>{m.location}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-2">
                          <span className="text-xs text-surface-400">Thermal:</span>
                          {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className={`w-3 h-3 rounded-sm ${i <= m.thermal_rating ? 'bg-yellow-400' : 'bg-surface-200'}`} />
                          ))}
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
        /* Optimizer Tab */
        <div className="space-y-6">
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Cost Optimization Analysis</h3>
            <div className="flex gap-4 items-end">
              <div className="flex-1">
                <label className="label">Select Project</label>
                <select className="select-field" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <button className="btn-primary" disabled={optimizing || !selectedProject} onClick={handleOptimize}>
                {optimizing ? 'Analyzing...' : 'Analyze Costs'}
              </button>
            </div>
          </div>

          {optimizations && (
            <>
              <div className="card bg-green-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-surface-800">Total Potential Savings</h3>
                    <p className="text-sm text-surface-500">By switching to cheaper alternatives</p>
                  </div>
                  <div className="text-3xl font-bold text-green-600">{formatKES(optimizations.total_potential_savings_kes)}</div>
                </div>
              </div>

              <div className="card">
                <h3 className="font-semibold text-surface-800 mb-4">Optimization Details</h3>
                <div className="space-y-3">
                  {optimizations.optimizations.filter(o => o.cheaper_alternative).map((opt, i) => (
                    <div key={i} className="border border-surface-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium text-surface-900">{opt.current_item}</div>
                          <div className="text-sm text-surface-500">
                            Current: {formatKES(opt.current_cost)} → Alternative: {formatKES(opt.cheaper_alternative!.unit_price)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-green-600 font-semibold">Save {formatKES(opt.cheaper_alternative!.potential_savings)}</div>
                          <div className="text-xs text-surface-400">{opt.cheaper_alternative!.supplier}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3 className="font-semibold text-surface-800 mb-3">Procurement Tips for Kenya</h3>
                <ul className="space-y-2">
                  {optimizations.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-surface-600">
                      <span className="text-primary-500">•</span>
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
