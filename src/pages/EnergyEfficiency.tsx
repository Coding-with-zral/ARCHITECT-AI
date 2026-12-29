import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { api } from '../utils/api';
import { formatKES } from '../utils/formatters';
import { useToast } from '../components/Toast';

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
  energy_rating?: string;
}

export default function EnergyEfficiency() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [result, setResult] = useState<EnergyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingRating, setSavingRating] = useState(false);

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

  const analyze = async (pid = selectedProject, list = projects) => {
    if (!pid) return;
    const project = list.find(p => p.id === pid);
    if (!project || project.total_area_sqm <= 0) return;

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
    } catch {
      notify('Failed to run energy analysis', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedProject && projects.length > 0) {
      analyze(selectedProject, projects);
    }
  }, [selectedProject, projects.length]);

  const handleProjectChange = (pid: string) => {
    setSelectedProject(pid);
    const next = new URLSearchParams(searchParams);
    if (pid) next.set('project', pid);
    else next.delete('project');
    setSearchParams(next, { replace: true });
  };

  const handleSaveRating = async () => {
    if (!selectedProject || !result) return;
    setSavingRating(true);
    try {
      await api.projects.update(selectedProject, { energy_rating: result.overall_rating });
      setProjects(prev =>
        prev.map(p => (p.id === selectedProject ? { ...p, energy_rating: result.overall_rating } : p))
      );
      notify(`Saved energy rating ${result.overall_rating} to project`);
    } catch {
      notify('Failed to update project energy rating', 'error');
    } finally {
      setSavingRating(false);
    }
  };

  const getRatingColor = (rating: string) => {
    if (rating === 'A+' || rating === 'A') return 'bg-green-600';
    if (rating === 'B') return 'bg-lime-600';
    if (rating === 'C') return 'bg-amber-500';
    return 'bg-orange-600';
  };

  const roiProjection = result
    ? Array.from({ length: 11 }, (_, year) => ({
        year: year === 0 ? 'Now' : `Yr ${year}`,
        net: year * result.total_annual_savings_kes - result.total_green_investment_kes,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Energy Efficiency</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Solar generation modeling, KPLC cost offsets, and 10-year green ROI projection.
          </p>
        </div>
        {result && (
          <button
            type="button"
            className="btn-primary text-sm self-start sm:self-auto whitespace-nowrap shrink-0"
            disabled={savingRating}
            onClick={handleSaveRating}
          >
            {savingRating ? 'Saving...' : `Save Rating (${result.overall_rating}) to Project`}
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <select
          className="select-field text-sm sm:w-80"
          value={selectedProject}
          onChange={e => handleProjectChange(e.target.value)}
        >
          <option value="">Select a project</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name} ({p.county})</option>)}
        </select>
        <button
          type="button"
          className="btn-secondary text-sm self-start whitespace-nowrap shrink-0"
          onClick={() => analyze()}
          disabled={loading || !selectedProject}
        >
          {loading ? 'Analyzing...' : 'Re-run Analysis'}
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-32 bg-surface-200 rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-64 bg-surface-200 rounded-xl animate-pulse" />
            <div className="h-64 bg-surface-200 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : result ? (
        <>
          <div className="bg-white rounded-xl border border-surface-200 p-6 flex flex-col sm:flex-row sm:items-center gap-6">
            <div className={`w-20 h-20 ${getRatingColor(result.overall_rating)} rounded-xl flex items-center justify-center text-white text-3xl font-bold shrink-0`}>
              {result.overall_rating}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-surface-500">Projected Rating</div>
              <h2 className="text-xl font-bold text-surface-900 mt-0.5">
                Efficiency Score: <span className="font-mono tabular-nums">{result.efficiency_score}/100</span>
              </h2>
              <div className="w-full bg-surface-100 rounded-full h-2 mt-3 overflow-hidden">
                <div
                  className={`h-full rounded-full ${getRatingColor(result.overall_rating)}`}
                  style={{ width: `${Math.min(result.efficiency_score, 100)}%` }}
                />
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="text-xs text-surface-500">Annual Savings Potential</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-green-700 mt-0.5">
                {formatKES(result.total_annual_savings_kes)}
              </div>
              <div className="text-xs text-surface-500 font-mono mt-1">
                Payback: {result.payback_period_years} years
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border border-surface-200 p-6 space-y-4">
              <h2 className="text-base font-semibold text-surface-900">Solar Energy Potential</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-surface-500">Roof Area</div>
                  <div className="font-mono tabular-nums font-bold text-surface-900 text-lg">{result.solar.roof_area_m2} m²</div>
                </div>
                <div>
                  <div className="text-xs text-surface-500">System Size</div>
                  <div className="font-mono tabular-nums font-bold text-surface-900 text-lg">{result.solar.panel_capacity_w}W</div>
                </div>
                <div>
                  <div className="text-xs text-surface-500">Panels (300W)</div>
                  <div className="font-mono tabular-nums font-bold text-surface-900 text-lg">{result.solar.num_panels}</div>
                </div>
                <div>
                  <div className="text-xs text-surface-500">Peak Sun Hours</div>
                  <div className="font-mono tabular-nums font-bold text-surface-900 text-lg">{result.solar.sun_hours_avg}h/day</div>
                </div>
              </div>
              <div className="pt-3 border-t border-surface-100 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-surface-500">Monthly Generation</span>
                  <span className="font-mono tabular-nums font-semibold text-surface-900">{result.solar.monthly_generation_kwh} kWh</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-500">Monthly Solar Offset</span>
                  <span className="font-mono tabular-nums font-semibold text-green-700">{formatKES(result.solar.monthly_savings_kes)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-500">Est. KPLC Bill</span>
                  <span className="font-mono tabular-nums font-medium text-surface-700">{formatKES(result.consumption.monthly_cost_kes)}/mo</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl border border-surface-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-surface-900">10-Year Net Savings Projection</h2>
                <span className="text-xs text-surface-500 font-mono">
                  Upfront: {formatKES(result.total_green_investment_kes)}
                </span>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={roiProjection}>
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v / 1000000).toFixed(1)}M`} />
                  <Tooltip formatter={(v: number) => [formatKES(v), 'Cumulative net']} />
                  <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" />
                  <Area type="monotone" dataKey="net" stroke="#16a34a" fill="#dcfce7" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h2 className="text-base font-semibold text-surface-900 mb-4">Green Building Measures</h2>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Measure</th>
                    <th>Description</th>
                    <th className="text-right">Investment</th>
                    <th className="text-right">Annual Savings</th>
                    <th className="text-right">Payback</th>
                  </tr>
                </thead>
                <tbody>
                  {result.green_features.filter(f => f.applicable).map((feature, i) => (
                    <tr key={i}>
                      <td className="font-semibold text-surface-900 whitespace-nowrap">{feature.name}</td>
                      <td className="text-surface-600">{feature.description}</td>
                      <td className="text-right font-mono tabular-nums">{formatKES(feature.cost_kes)}</td>
                      <td className="text-right font-mono tabular-nums text-green-700 font-medium">{formatKES(feature.annual_savings_kes)}</td>
                      <td className="text-right font-mono tabular-nums text-surface-700">{feature.payback_years} yrs</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h2 className="text-base font-semibold text-surface-900 mb-3">Kenya Solar & Efficiency Notes</h2>
            <ul className="space-y-2 text-sm text-surface-600 list-disc pl-5">
              {result.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl border border-surface-200 text-center py-16">
          <p className="text-sm text-surface-500">Select a project with a positive floor area to model energy efficiency.</p>
        </div>
      )}
    </div>
  );
}
