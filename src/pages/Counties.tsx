import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { api } from '../utils/api';
import { formatKES, COUNTY_COLORS, downloadCsv } from '../utils/formatters';
import { useToast } from '../components/Toast';

interface CountyRecord {
  name: string;
  region: string;
  avg_cost_sqm: number;
  soil: string;
  climate: string;
  population: string;
}

const REGIONS = ['All', 'Central', 'Coast', 'Rift Valley', 'Western', 'Eastern'];
const PROJECT_MULTIPLIERS: Record<string, number> = {
  residential: 1.0,
  mixed_use: 1.18,
  commercial: 1.35,
  institutional: 1.28,
  industrial: 0.85,
};

function getSoilNote(soil: string): string {
  const lower = soil.toLowerCase();
  if (lower.includes('black cotton')) return 'Raft or excavated strip foundation (1.5m+) recommended.';
  if (lower.includes('coral') || lower.includes('coastal')) return 'Sulfate-resistant cement and corrosion-protected rebar.';
  if (lower.includes('volcanic')) return 'Good bearing capacity; verify moisture levels before pouring.';
  return 'Conduct standard geotechnical bearing test prior to excavation.';
}

export default function Counties() {
  const { notify } = useToast();
  const [counties, setCounties] = useState<CountyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [regionFilter, setRegionFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'cost_desc' | 'cost_asc' | 'name'>('cost_desc');

  // Quick County Budget Calculator
  const [calcCounty, setCalcCounty] = useState('Nairobi');
  const [calcArea, setCalcArea] = useState(200);
  const [calcType, setCalcType] = useState('residential');
  const [includeContingency, setIncludeContingency] = useState(true);

  useEffect(() => {
    api.counties
      .list()
      .then(data => {
        const list = data as CountyRecord[];
        setCounties(list);
        if (list.length > 0 && !list.some(c => c.name === 'Nairobi')) {
          setCalcCounty(list[0].name);
        }
      })
      .catch(() => notify('Failed to load county benchmarks', 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = counties.filter(c => {
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.soil.toLowerCase().includes(q) && !c.climate.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'cost_asc') return a.avg_cost_sqm - b.avg_cost_sqm;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.avg_cost_sqm - a.avg_cost_sqm;
    });
  }, [counties, regionFilter, search, sortBy]);

  const selectedCalc = counties.find(c => c.name === calcCounty) || counties[0];
  const baseEstimate = selectedCalc
    ? Math.round(selectedCalc.avg_cost_sqm * Math.max(calcArea, 0) * (PROJECT_MULTIPLIERS[calcType] || 1))
    : 0;
  const estimatedWithCont = includeContingency ? Math.round(baseEstimate * 1.1) : baseEstimate;

  const avgNationalCost = useMemo(() => {
    if (counties.length === 0) return 0;
    return Math.round(counties.reduce((s, c) => s + c.avg_cost_sqm, 0) / counties.length);
  }, [counties]);

  const handleExport = () => {
    downloadCsv(
      'kenya-county-benchmarks.csv',
      ['County', 'Region', 'Avg Cost (KES/m²)', 'Soil Type', 'Climate', 'Population'],
      filtered.map(c => [c.name, c.region, c.avg_cost_sqm, c.soil, c.climate, c.population])
    );
    notify('Exported county benchmarks CSV');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">County Benchmarks</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Regional construction costs, soil conditions, and climate guidance across 15 Kenyan counties.
          </p>
        </div>
        <button type="button" className="btn-secondary text-sm self-start sm:self-auto whitespace-nowrap shrink-0" onClick={handleExport} disabled={filtered.length === 0}>
          Export CSV
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card h-80 animate-pulse bg-surface-100" />
          <div className="card h-80 animate-pulse bg-surface-100" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">Counties Covered</div>
              <div className="text-2xl font-bold text-surface-900 mt-1 tabular-nums">{counties.length}</div>
              <div className="text-xs text-surface-500 mt-1">5 major geographic regions</div>
            </div>
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">Average Rate</div>
              <div className="text-2xl font-bold text-surface-900 mt-1 font-mono tabular-nums">{formatKES(avgNationalCost)}/m²</div>
              <div className="text-xs text-surface-500 mt-1">Baseline residential construction</div>
            </div>
            <div className="bg-white rounded-xl border border-surface-200 p-5">
              <div className="text-xs font-medium text-surface-500">Highest Benchmark</div>
              <div className="text-2xl font-bold text-surface-900 mt-1 font-mono tabular-nums">
                {counties.length > 0 ? formatKES(Math.max(...counties.map(c => c.avg_cost_sqm))) : '—'}/m²
              </div>
              <div className="text-xs text-surface-500 mt-1">Nairobi metropolitan corridor</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            <div className="lg:col-span-2 bg-white rounded-xl border border-surface-200 p-6 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-base font-semibold text-surface-900">Average Cost per m² (KES)</h2>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-100 rounded-lg">
                  {REGIONS.map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRegionFilter(r)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        regionFilter === r
                          ? 'bg-white text-surface-900 shadow-sm'
                          : 'text-surface-600 hover:text-surface-900'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 min-h-[280px]">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={filtered} margin={{ top: 8, right: 12, left: 0, bottom: 28 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-28} textAnchor="end" interval={0} height={54} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value: number) => [formatKES(value), 'Avg / m²']} />
                    <Bar dataKey="avg_cost_sqm" radius={[4, 4, 0, 0]}>
                      {filtered.map(entry => (
                        <Cell key={entry.name} fill={COUNTY_COLORS[entry.region] || '#0284c7'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-surface-200 p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-surface-900">Quick Budget Estimator</h2>
                  <p className="text-xs text-surface-500 mt-0.5">Instant ballpark estimate using county rates</p>
                </div>

                <div>
                  <label className="label">County</label>
                  <select className="select-field text-sm" value={calcCounty} onChange={e => setCalcCounty(e.target.value)}>
                    {counties.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Floor Area (m²)</label>
                    <input
                      type="number"
                      min={10}
                      className="input-field text-sm font-mono tabular-nums"
                      value={calcArea}
                      onChange={e => setCalcArea(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </div>
                  <div>
                    <label className="label">Building Type</label>
                    <select className="select-field text-sm" value={calcType} onChange={e => setCalcType(e.target.value)}>
                      <option value="residential">Residential</option>
                      <option value="mixed_use">Mixed Use</option>
                      <option value="commercial">Commercial</option>
                      <option value="institutional">Institutional</option>
                      <option value="industrial">Industrial</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-surface-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeContingency}
                    onChange={e => setIncludeContingency(e.target.checked)}
                    className="rounded border-surface-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span>Include 10% construction contingency</span>
                </label>
              </div>

              <div className="mt-6 pt-5 border-t border-surface-100 space-y-3">
                <div>
                  <div className="text-xs text-surface-500">Estimated Total</div>
                  <div className="text-2xl font-bold text-primary-700 font-mono tabular-nums mt-0.5">
                    {formatKES(estimatedWithCont)}
                  </div>
                </div>
                {selectedCalc && (
                  <p className="text-xs text-surface-600 leading-relaxed">
                    <span className="font-semibold text-surface-800">{selectedCalc.soil}:</span>{' '}
                    {getSoilNote(selectedCalc.soil)}
                  </p>
                )}
                <Link
                  to={`/projects?new=1&county=${encodeURIComponent(calcCounty)}&area=${calcArea}&type=${calcType}`}
                  className="btn-primary w-full text-center text-sm block"
                >
                  Start Project in {calcCounty}
                </Link>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-surface-900">
                Regional Soil & Rate Directory ({filtered.length})
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  className="input-field text-sm sm:w-56"
                  placeholder="Search county, soil, climate..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                <select
                  className="select-field text-sm sm:w-44"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as 'cost_desc' | 'cost_asc' | 'name')}
                >
                  <option value="cost_desc">Highest cost first</option>
                  <option value="cost_asc">Lowest cost first</option>
                  <option value="name">Alphabetical</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="text-center py-12 text-surface-500 text-sm">
                No counties match your current filter.
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>County</th>
                      <th>Region</th>
                      <th className="text-right">Avg Cost / m²</th>
                      <th>Soil Profile</th>
                      <th>Climate</th>
                      <th className="text-right">Population</th>
                      <th>Foundation Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(c => (
                      <tr key={c.name}>
                        <td className="font-semibold text-surface-900">{c.name}</td>
                        <td className="text-surface-600">{c.region}</td>
                        <td className="text-right font-mono tabular-nums font-medium text-surface-900">
                          {formatKES(c.avg_cost_sqm)}
                        </td>
                        <td className="text-surface-700">{c.soil}</td>
                        <td className="text-surface-600">{c.climate}</td>
                        <td className="text-right font-mono tabular-nums text-surface-600">{c.population}</td>
                        <td className="text-xs text-surface-500 max-w-xs">{getSoilNote(c.soil)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
