import { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { formatKES } from '../utils/formatters';

interface EnergyResult {
  solar: {
    roof_area_m2: number;
    panel_capacity_w: number;
    num_panels: number;
    sun_hours_avg: number;
    monthly_generation_kwh: number;
    monthly_savings_kes: number;
  };
  consumption: {
    monthly_kwh: number;
    annual_kwh: number;
    annual_cost_kes: number;
    monthly_cost_kes: number;
  };
  overall_rating: string;
  efficiency_score: number;
  green_features: {
    name: string;
    description: string;
    cost_kes: number;
    annual_savings_kes: number;
    payback_years: number;
    applicable: boolean;
  }[];
  recommendations: string[];
  total_green_investment_kes: number;
  total_annual_savings_kes: number;
  payback_period_years: number;
}

interface Project {
  id: string;
  name: string;
  total_area_sqm: number;
  num_floors: number;
  num_bedrooms: number;
  county: string;
  project_type: string;
}

export default function EnergyEfficiency() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [result, setResult] = useState<EnergyResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.projects.list().then(p => {
      const list = p as Project[];
      setProjects(list);
      if (list.length > 0) setSelectedProject(list[0].id);
    });
  }, []);

  const analyze = async () => {
    if (!selectedProject) return;
    const project = projects.find(p => p.id === selectedProject);
    if (!project) return;

    setLoading(true);
    try {
      const energyResult = await api.energy.analyze({
        total_area_sqm: project.total_area_sqm,
        num_floors: project.num_floors,
        num_bedrooms: project.num_bedrooms,
        county: project.county,
        project_type: project.project_type,
      });
      setResult(energyResult as EnergyResult);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getRatingColor = (rating: string) => {
    if (rating === 'A+' || rating === 'A') return 'bg-green-500';
    if (rating === 'B') return 'bg-lime-500';
    if (rating === 'C') return 'bg-yellow-500';
    return 'bg-orange-500';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-surface-900">Energy Efficiency</h1>
        <p className="text-surface-500 mt-1">Solar potential, green features, and energy optimization for Kenya</p>
      </div>

      {/* Input */}
      <div className="card">
        <h3 className="font-semibold text-surface-800 mb-4">Analyze Energy Efficiency</h3>
        <div className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="label">Select Project</label>
            <select className="select-field" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name} ({p.county})</option>)}
            </select>
          </div>
          <button className="btn-primary" onClick={analyze} disabled={loading}>
            {loading ? 'Analyzing...' : '⚡ Analyze Energy'}
          </button>
        </div>
      </div>

      {result && (
        <>
          {/* Rating Card */}
          <div className="card bg-gradient-to-r from-yellow-50 to-green-50">
            <div className="flex items-center gap-6">
              <div className={`w-24 h-24 ${getRatingColor(result.overall_rating)} rounded-2xl flex items-center justify-center text-white text-4xl font-bold shadow-lg`}>
                {result.overall_rating}
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-bold text-surface-900">Energy Efficiency Rating: {result.overall_rating}</h3>
                <p className="text-surface-600">Score: {result.efficiency_score}/100</p>
                <div className="w-full bg-surface-200 rounded-full h-3 mt-2">
                  <div
                    className={`h-3 rounded-full ${getRatingColor(result.overall_rating)}`}
                    style={{ width: `${Math.min(result.efficiency_score, 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-surface-500">Annual Savings Potential</div>
                <div className="text-3xl font-bold text-green-600">{formatKES(result.total_annual_savings_kes)}</div>
                <div className="text-xs text-surface-400 mt-1">Payback: {result.payback_period_years} years</div>
              </div>
            </div>
          </div>

          {/* Solar & Consumption */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Solar */}
            <div className="card">
              <h3 className="font-semibold text-surface-800 mb-4 flex items-center gap-2">
                ☀️ Solar Energy Potential
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-yellow-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Roof Area</div>
                  <div className="text-xl font-bold text-yellow-700">{result.solar.roof_area_m2} m²</div>
                </div>
                <div className="bg-yellow-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">System Capacity</div>
                  <div className="text-xl font-bold text-yellow-700">{result.solar.panel_capacity_w}W</div>
                </div>
                <div className="bg-yellow-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Number of Panels</div>
                  <div className="text-xl font-bold text-yellow-700">{result.solar.num_panels}</div>
                </div>
                <div className="bg-yellow-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Avg Sun Hours</div>
                  <div className="text-xl font-bold text-yellow-700">{result.solar.sun_hours_avg}h</div>
                </div>
                <div className="col-span-2 bg-green-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Monthly Generation</div>
                  <div className="text-xl font-bold text-green-700">{result.solar.monthly_generation_kwh} kWh</div>
                </div>
                <div className="col-span-2 bg-green-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Monthly Solar Savings</div>
                  <div className="text-xl font-bold text-green-700">{formatKES(result.solar.monthly_savings_kes)}</div>
                </div>
              </div>
            </div>

            {/* Consumption */}
            <div className="card">
              <h3 className="font-semibold text-surface-800 mb-4 flex items-center gap-2">
                ⚡ Energy Consumption
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-red-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Monthly Usage</div>
                  <div className="text-xl font-bold text-red-700">{result.consumption.monthly_kwh} kWh</div>
                </div>
                <div className="bg-red-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Annual Usage</div>
                  <div className="text-xl font-bold text-red-700">{result.consumption.annual_kwh.toLocaleString()} kWh</div>
                </div>
                <div className="col-span-2 bg-surface-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Monthly Cost (KPLC)</div>
                  <div className="text-xl font-bold text-surface-700">{formatKES(result.consumption.monthly_cost_kes)}</div>
                </div>
                <div className="col-span-2 bg-surface-50 rounded-lg p-3">
                  <div className="text-xs text-surface-500">Annual Cost (KPLC)</div>
                  <div className="text-xl font-bold text-surface-700">{formatKES(result.consumption.annual_cost_kes)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Green Features */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">🌱 Green Building Features</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {result.green_features.filter(f => f.applicable).map((feature, i) => (
                <div key={i} className="border border-surface-200 rounded-xl p-4 hover:border-green-300 transition-colors">
                  <h4 className="font-medium text-surface-900">{feature.name}</h4>
                  <p className="text-xs text-surface-500 mt-1 mb-3">{feature.description}</p>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="bg-surface-50 rounded p-2">
                      <div className="text-xs text-surface-400">Investment</div>
                      <div className="font-semibold">{formatKES(feature.cost_kes)}</div>
                    </div>
                    <div className="bg-green-50 rounded p-2">
                      <div className="text-xs text-surface-400">Annual Savings</div>
                      <div className="font-semibold text-green-600">{formatKES(feature.annual_savings_kes)}</div>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-surface-500">
                    Payback period: <span className="font-medium text-primary-600">{feature.payback_years} years</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Investment Summary */}
          <div className="card bg-primary-50">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-surface-800">Total Green Investment</h3>
                <p className="text-sm text-surface-500">All recommended green features combined</p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold text-primary-600">{formatKES(result.total_green_investment_kes)}</div>
                <div className="text-sm text-green-600">Saves {formatKES(result.total_annual_savings_kes)}/year</div>
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-3">Kenya Energy Tips</h3>
            <ul className="space-y-2">
              {result.recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-surface-600">
                  <span className="text-yellow-500 mt-0.5">💡</span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
