import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';
import { useToast } from '../components/Toast';

interface Stats {
  total_projects: number;
  active_projects: number;
  total_estimated_cost_kes: number;
  average_cost_per_sqm: number;
  energy_efficient_projects: number;
  projects_by_status: Record<string, number>;
  projects_by_type: Record<string, number>;
  projects_by_county?: { county: string; count: number; total_cost: number }[];
  monthly_costs: { month: string; cost: number }[];
}

interface InsightAlert {
  id: string;
  project_id: string;
  project_name: string;
  category: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  impact_kes: number;
  action_path: string;
}

interface InsightsPayload {
  summary: {
    total_projects_analyzed: number;
    over_budget_projects: number;
    solar_upgrade_opportunities: number;
    high_risk_sites: number;
    total_identified_savings_kes: number;
    active_alerts: number;
  };
  alerts: InsightAlert[];
  generated_at: string;
}

interface ProjectSummary {
  id: string;
  name: string;
  project_type: string;
  county: string;
  location: string;
  total_area_sqm: number;
  estimated_cost_kes: number;
  energy_rating: string;
  status: string;
}

const PIE_COLORS = ['#0284c7', '#16a34a', '#ea580c', '#6366f1', '#d97706', '#0891b2'];

export default function Dashboard() {
  const { notify } = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [insights, setInsights] = useState<InsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);

  useEffect(() => {
    load();
  }, []);

  const load = () => {
    setLoading(true);
    Promise.all([api.projects.stats(), api.projects.list(), api.insights.summary()])
      .then(([s, p, ins]) => {
        setStats(s as Stats);
        setProjects(p as ProjectSummary[]);
        setInsights(ins as InsightsPayload);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  const handleRecalculateAll = async () => {
    if (!window.confirm('Re-analyze these fictional projects in this tab? This replaces the sample calculations.')) return;
    setRecalculating(true);
    try {
      const res = await api.insights.recalculate({ confirm_replace: true, include_costs: true, include_plans: true });
      notify(`Re-analyzed ${res.recalculated_projects} projects using county benchmarks`);
      load();
    } catch {
      notify('Failed to recalculate portfolio', 'error');
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (!stats) {
    return (
      <div className="bg-white rounded-xl border border-surface-200 text-center py-16 px-6">
        <p className="text-surface-600 mb-4">Unable to load dashboard metrics.</p>
        <button type="button" className="btn-primary" onClick={load}>Retry</button>
      </div>
    );
  }

  const statusData = Object.entries(stats.projects_by_status).map(([name, value]) => ({
    name: capitalizeFirst(name),
    value,
  }));

  const typeData = Object.entries(stats.projects_by_type).map(([name, value]) => ({
    name: capitalizeFirst(name),
    value,
  }));

  const countyData = stats.projects_by_county || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Portfolio Overview</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Automatically analyzed budgets, energy efficiency, county soil risks, and procurement savings.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            className="btn-secondary text-sm whitespace-nowrap shrink-0"
            disabled={recalculating}
            onClick={handleRecalculateAll}
          >
            {recalculating ? 'Analyzing...' : 'Re-analyze All'}
          </button>
          <Link to="/counties" className="btn-secondary text-sm whitespace-nowrap shrink-0">
            County Benchmarks
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Total Projects" value={stats.total_projects.toString()} sub={`${stats.active_projects} active`} />
        <StatCard label="Portfolio Value" value={formatKES(stats.total_estimated_cost_kes)} sub="Estimated KES" mono />
        <StatCard label="Average Rate" value={formatKES(stats.average_cost_per_sqm)} sub="Per square meter" mono />
        <StatCard
          label="Savings Found"
          value={insights ? formatKES(insights.summary.total_identified_savings_kes) : '—'}
          sub="From material catalog"
          mono
        />
        <StatCard
          label="High Efficiency"
          value={`${stats.energy_efficient_projects}/${stats.total_projects}`}
          sub="Rated B or higher"
          mono
        />
      </div>

      {/* Automated Data Analysis Insights */}
      {insights && insights.alerts.length > 0 && (
        <div className="bg-white rounded-xl border border-surface-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-surface-900">Automated Data Insights</h2>
              <p className="text-xs text-surface-500 mt-0.5">
                {insights.summary.over_budget_projects} over budget · {insights.summary.solar_upgrade_opportunities} solar upgrades · {insights.summary.high_risk_sites} high-risk soil/seismic sites
              </p>
            </div>
            <span className="text-xs font-mono text-surface-500">
              {insights.summary.active_alerts} findings
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {insights.alerts.slice(0, 6).map(alert => (
              <Link
                key={alert.id}
                to={alert.action_path}
                className="border border-surface-200 hover:border-primary-300 rounded-lg p-4 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="text-surface-500 capitalize">{alert.category}</span>
                    <span className={`font-semibold capitalize ${
                      alert.severity === 'high' ? 'text-red-700' : alert.severity === 'medium' ? 'text-amber-700' : 'text-green-700'
                    }`}>
                      {alert.severity}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-surface-900">{alert.project_name}</div>
                  <div className="text-xs font-medium text-surface-700 mt-0.5">{alert.title}</div>
                  <p className="text-xs text-surface-500 mt-1 line-clamp-2">{alert.detail}</p>
                </div>
                {alert.impact_kes > 0 && (
                  <div className="text-xs font-mono tabular-nums font-semibold text-primary-700 mt-3 pt-2 border-t border-surface-100">
                    Impact: {formatKES(alert.impact_kes)}
                  </div>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-surface-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-surface-900">Monthly Cost Projection</h2>
            <span className="text-xs text-surface-500 font-mono tabular-nums">KES millions</span>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stats.monthly_costs}>
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `${(v / 1000000).toFixed(0)}M`} />
              <Tooltip formatter={(v: number) => [formatKES(v), 'Projected spend']} />
              <Bar dataKey="cost" fill="#0284c7" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-surface-200 p-6 flex flex-col">
          <h2 className="text-base font-semibold text-surface-900 mb-2">Projects by Type</h2>
          <ResponsiveContainer width="100%" height={190}>
            <PieChart>
              <Pie
                data={typeData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={75}
                paddingAngle={2}
              >
                {typeData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-3 pt-3 border-t border-surface-100 space-y-2">
            {statusData.map(s => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <span className="text-surface-600">{s.name}</span>
                <span className="font-mono tabular-nums font-semibold text-surface-900">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Projects & County Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-surface-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-surface-900">Recent Projects</h2>
            <Link to="/projects" className="text-primary-600 hover:text-primary-700 text-sm font-medium whitespace-nowrap">
              View All
            </Link>
          </div>
          {projects.length === 0 ? (
            <div className="text-center py-10 text-sm text-surface-500">
              No projects yet. <Link to="/projects?new=1" className="text-primary-600 font-medium underline">Create your first project</Link>.
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>County</th>
                    <th className="text-right">Area</th>
                    <th className="text-right">Est. Cost</th>
                    <th>Rating</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.slice(0, 6).map(p => (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/cost-estimator?project=${p.id}`} className="font-medium text-surface-900 hover:text-primary-600">
                          {p.name}
                        </Link>
                        <div className="text-xs text-surface-500">
                          {capitalizeFirst(p.project_type)} · {p.location || p.county}
                        </div>
                      </td>
                      <td className="text-surface-700">{p.county || 'Nairobi'}</td>
                      <td className="text-right font-mono tabular-nums text-surface-700">
                        {p.total_area_sqm.toLocaleString()} m²
                      </td>
                      <td className="text-right font-mono tabular-nums font-medium text-surface-900">
                        {formatKES(p.estimated_cost_kes)}
                      </td>
                      <td className={`font-mono font-semibold text-xs ${getEnergyTextClass(p.energy_rating)}`}>
                        {p.energy_rating}
                      </td>
                      <td className="text-xs font-medium text-surface-700 capitalize">
                        {p.status.replace(/_/g, ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-surface-200 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-surface-900 mb-4">Spend by County</h2>
            <div className="space-y-3">
              {countyData.map(c => {
                const pct = stats.total_estimated_cost_kes > 0
                  ? Math.round((Number(c.total_cost) / stats.total_estimated_cost_kes) * 100)
                  : 0;
                return (
                  <div key={c.county}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-surface-800">
                        {c.county} · {c.count} {Number(c.count) === 1 ? 'project' : 'projects'}
                      </span>
                      <span className="font-mono tabular-nums text-surface-600">{formatKES(Number(c.total_cost))}</span>
                    </div>
                    <div className="h-1.5 bg-surface-100 rounded-full overflow-hidden">
                      <div className="h-full bg-primary-600 rounded-full" style={{ width: `${Math.max(pct, 3)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-surface-100 grid grid-cols-2 gap-2">
            {[
              { label: 'Floor Plans', path: '/floor-plans' },
              { label: 'Cost Estimator', path: '/cost-estimator' },
              { label: 'Structural', path: '/structural' },
              { label: 'Energy', path: '/energy' },
            ].map(link => (
              <Link
                key={link.path}
                to={link.path}
                className="text-center py-2 px-3 rounded-lg border border-surface-200 text-xs font-medium text-surface-700 hover:bg-surface-50 hover:border-primary-300 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, mono }: { label: string; value: string; sub: string; mono?: boolean }) {
  return (
    <div className="bg-white rounded-xl border border-surface-200 p-4">
      <div className="text-xs font-medium text-surface-500">{label}</div>
      <div className={`text-xl font-bold text-surface-900 mt-1 truncate ${mono ? 'font-mono tabular-nums' : 'tabular-nums'}`}>
        {value}
      </div>
      <div className="text-xs text-surface-500 mt-1">{sub}</div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 bg-surface-200 rounded" />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="h-24 bg-surface-200 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-80 bg-surface-200 rounded-xl" />
        <div className="h-80 bg-surface-200 rounded-xl" />
      </div>
    </div>
  );
}

function getEnergyTextClass(rating: string): string {
  if (rating === 'A' || rating === 'A+') return 'text-green-700';
  if (rating === 'B') return 'text-lime-700';
  if (rating === 'C') return 'text-amber-700';
  return 'text-red-700';
}
