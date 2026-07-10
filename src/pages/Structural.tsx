import { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst, getPriorityColor } from '../utils/formatters';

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

export default function Structural() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [suggestions, setSuggestions] = useState<StructuralSuggestion[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.projects.list().then(p => {
      const list = p as Project[];
      setProjects(list);
      if (list.length > 0) setSelectedProject(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (selectedProject) {
      setLoading(true);
      Promise.all([
        api.structural.list(selectedProject),
        api.structural.analyze(selectedProject),
      ]).then(([s, a]) => {
        setSuggestions(s as StructuralSuggestion[]);
        setAnalysis(a as Analysis);
      }).catch(console.error).finally(() => setLoading(false));
    }
  }, [selectedProject]);

  const getRiskColor = (risk: string) => {
    if (risk === 'high' || risk === 'moderate') return 'bg-red-100 text-red-700 border-red-200';
    if (risk === 'low-moderate') return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    return 'bg-green-100 text-green-700 border-green-200';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-surface-900">Structural Analysis</h1>
        <p className="text-surface-500 mt-1">Building structural suggestions and county-based analysis</p>
      </div>

      <select className="select-field w-72" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
        <option value="">Select a project</option>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="card h-32 animate-pulse bg-surface-100" />)}
        </div>
      ) : analysis ? (
        <>
          {/* County Info */}
          <div className="card bg-gradient-to-r from-primary-50 to-blue-50">
            <h3 className="font-semibold text-surface-800 mb-3">County Analysis: {analysis.county_info.county}</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-surface-500">Soil Type</div>
                <div className="font-medium">{analysis.county_info.soil}</div>
              </div>
              <div>
                <div className="text-xs text-surface-500">Seismic Zone</div>
                <div className="font-medium">Zone {analysis.county_info.seismic_zone}</div>
              </div>
              <div>
                <div className="text-xs text-surface-500">Design Wind Speed</div>
                <div className="font-medium">{analysis.county_info.wind_speed} km/h</div>
              </div>
              <div>
                <div className="text-xs text-surface-500">Annual Rainfall</div>
                <div className="font-medium">{analysis.county_info.rainfall_mm} mm</div>
              </div>
            </div>
          </div>

          {/* Risk Assessment */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Risk Assessment</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(analysis.risk_assessment).map(([key, value]) => (
                <div key={key} className={`p-4 rounded-xl border ${getRiskColor(value)}`}>
                  <div className="text-xs uppercase tracking-wide opacity-75">{key.replace(/_/g, ' ')}</div>
                  <div className="text-lg font-bold mt-1 capitalize">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Structural Requirements */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Structural Requirements (Kenya Building Codes)</h3>
            <div className="space-y-4">
              {analysis.structural_requirements.map((req, i) => (
                <div key={i} className="border border-surface-200 rounded-xl p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="font-medium text-surface-900">{req.element}</h4>
                    <div className="flex items-center gap-2">
                      <span className="badge bg-surface-100 text-surface-600">{req.code_reference}</span>
                      <span className="font-semibold text-primary-600">{formatKES(req.estimated_cost_kes)}</span>
                    </div>
                  </div>
                  <p className="text-sm text-surface-600">{req.requirement}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div className="card">
              <h3 className="font-semibold text-surface-800 mb-4">Structural Suggestions</h3>
              <div className="space-y-3">
                {suggestions.map(s => (
                  <div key={s.id} className={`border-l-4 p-4 rounded-r-xl bg-white border ${
                    s.priority === 'critical' ? 'border-red-500' :
                    s.priority === 'high' ? 'border-orange-400' :
                    s.priority === 'medium' ? 'border-yellow-400' : 'border-green-400'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-surface-900">{s.title}</h4>
                          <span className={`badge ${getPriorityColor(s.priority)}`}>{s.priority}</span>
                        </div>
                        <p className="text-sm text-surface-600 mt-1">{s.description}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-surface-400">Cost Impact</div>
                        <div className="font-medium">{formatKES(s.estimated_cost_impact_kes)}</div>
                      </div>
                    </div>
                    <div className="text-xs text-surface-400 mt-2">Ref: {s.building_code_reference}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card text-center py-16">
          <div className="text-4xl mb-4">🏗️</div>
          <h3 className="text-lg font-semibold text-surface-700">Select a project for structural analysis</h3>
        </div>
      )}
    </div>
  );
}
