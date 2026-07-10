import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../utils/api';
import { formatKES, getStatusColor, getProjectTypeIcon } from '../utils/formatters';

interface Stats {
  total_projects: number;
  active_projects: number;
  total_estimated_cost_kes: number;
  average_cost_per_sqm: number;
  energy_efficient_projects: number;
  projects_by_status: Record<string, number>;
  projects_by_type: Record<string, number>;
  monthly_costs: { month: string; cost: number }[];
}

const PIE_COLORS = ['#0ea5e9', '#22c55e', '#f97316', '#a855f7', '#ef4444', '#06b6d4'];

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [projects, setProjects] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = () => {
    setLoading(true);
    Promise.all([api.projects.stats(), api.projects.list()])
      .then(([s, p]) => {
        setStats(s as Stats);
        setProjects(p);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  if (loading) return <LoadingSkeleton />;
  if (!stats) return (
    <div className="text-center py-20">
      <p className="text-surface-500 mb-4">Failed to load dashboard</p>
      <button className="btn-primary" onClick={load}>Retry</button>
    </div>
  );

  const statusData = Object.entries(stats.projects_by_status).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value,
  }));

  const typeData = Object.entries(stats.projects_by_type).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value,
  }));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-surface-900">Dashboard</h1>
        <p className="text-surface-500 mt-1">Welcome to ArchitectAI Kenya - Smart Building Design Platform</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Projects"
          value={stats.total_projects.toString()}
          icon="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
          color="bg-primary-500"
        />
        <StatCard
          title="Active Projects"
          value={stats.active_projects.toString()}
          icon="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
          color="bg-green-500"
        />
        <StatCard
          title="Total Estimated"
          value={formatKES(stats.total_estimated_cost_kes)}
          icon="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          color="bg-accent-500"
        />
        <StatCard
          title="Avg Cost/m²"
          value={formatKES(stats.average_cost_per_sqm)}
          icon="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5z"
          color="bg-purple-500"
        />
        <StatCard
          title="Energy Efficient"
          value={`${stats.energy_efficient_projects}/${stats.total_projects}`}
          icon="M13 10V3L4 14h7v7l9-11h-7z"
          color="bg-yellow-500"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Costs */}
        <div className="card">
          <h3 className="text-lg font-semibold text-surface-800 mb-4">Monthly Cost Projection</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.monthly_costs}>
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `${(v / 1000000).toFixed(0)}M`} />
              <Tooltip formatter={(v: number) => formatKES(v)} />
              <Bar dataKey="cost" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Project Distribution */}
        <div className="card">
          <h3 className="text-lg font-semibold text-surface-800 mb-4">Projects by Type</h3>
          <div className="flex items-center">
            <ResponsiveContainer width="50%" height={250}>
              <PieChart>
                <Pie data={typeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {typeData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {statusData.map((s, i) => (
                <div key={s.name} className="flex items-center gap-2 text-sm">
                  <span className={`badge ${getStatusColor(s.name.toLowerCase().replace(/ /g, '_'))}`}>
                    {s.value}
                  </span>
                  <span className="text-surface-600">{s.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Projects */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-surface-800">Recent Projects</h3>
          <Link to="/projects" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
            View All →
          </Link>
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Type</th>
                <th>Location</th>
                <th>Area</th>
                <th>Est. Cost</th>
                <th>Energy</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(projects as Record<string, unknown>[]).slice(0, 5).map((p) => (
                <tr key={p.id as string}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{getProjectTypeIcon(p.project_type as string)}</span>
                      <div>
                        <div className="font-medium text-surface-900">{p.name as string}</div>
                        <div className="text-xs text-surface-400">{(p.county as string) || 'Nairobi'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="capitalize">{(p.project_type as string).replace(/_/g, ' ')}</td>
                  <td>{p.location as string}</td>
                  <td>{(p.total_area_sqm as number).toLocaleString()} m²</td>
                  <td className="font-medium">{formatKES(p.estimated_cost_kes as number)}</td>
                  <td>
                    <span className={`badge ${getEnergyBadge(p.energy_rating as string)}`}>
                      {p.energy_rating as string}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${getStatusColor(p.status as string)}`}>
                      {(p.status as string).replace(/_/g, ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'New Project', path: '/projects', color: 'bg-primary-500', icon: 'M12 4v16m8-8H4' },
          { label: 'Floor Plans', path: '/floor-plans', color: 'bg-green-500', icon: 'M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5z' },
          { label: 'Cost Estimator', path: '/cost-estimator', color: 'bg-accent-500', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 1v8m0 0v1' },
          { label: 'Energy Analysis', path: '/energy', color: 'bg-yellow-500', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
        ].map(action => (
          <Link key={action.path} to={action.path} className="card-hover group">
            <div className={`w-10 h-10 ${action.color} rounded-lg flex items-center justify-center mb-3`}>
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={action.icon} />
              </svg>
            </div>
            <span className="font-medium text-surface-700 group-hover:text-primary-600 transition-colors">{action.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: string; icon: string; color: string }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center flex-shrink-0`}>
        <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={icon} />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="text-xs text-surface-500 font-medium uppercase tracking-wide">{title}</div>
        <div className="text-xl font-bold text-surface-900 truncate">{value}</div>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-8 w-48 bg-surface-200 rounded" />
      <div className="grid grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="card h-24 bg-surface-100" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-6">
        <div className="card h-80 bg-surface-100" />
        <div className="card h-80 bg-surface-100" />
      </div>
    </div>
  );
}

function getEnergyBadge(rating: string): string {
  if (rating === 'A' || rating === 'A+') return 'bg-green-100 text-green-700';
  if (rating === 'B') return 'bg-lime-100 text-lime-700';
  if (rating === 'C') return 'bg-yellow-100 text-yellow-700';
  return 'bg-red-100 text-red-700';
}
