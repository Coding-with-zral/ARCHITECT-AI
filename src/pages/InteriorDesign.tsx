import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';
import { useToast } from '../components/Toast';

interface Suggestion {
  room_type: string;
  selected_style: string;
  description: string;
  colors: string[];
  materials: string[];
  furniture: { name: string; description: string; price_range: string; supplier: string }[];
  estimated_cost_kes: number;
  available_styles: string[];
  tips: string[];
}

interface StyleOption {
  id: string;
  name: string;
  description: string;
}

interface ProjectOption {
  id: string;
  name: string;
}

const ROOM_TYPES = ['living', 'bedroom', 'kitchen', 'bathroom'];

export default function InteriorDesign() {
  const { notify } = useToast();
  const [selectedRoom, setSelectedRoom] = useState('living');
  const [roomStyles, setRoomStyles] = useState<StyleOption[]>([]);
  const [selectedStyle, setSelectedStyle] = useState('');
  const [budgetLevel, setBudgetLevel] = useState('mid');
  const [areaSqm, setAreaSqm] = useState(25);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [loading, setLoading] = useState(false);

  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [targetProject, setTargetProject] = useState('');
  const [addingToBoq, setAddingToBoq] = useState(false);

  useEffect(() => {
    api.projects.list().then(p => {
      const list = p as ProjectOption[];
      setProjects(list);
      if (list.length > 0) setTargetProject(list[0].id);
    });
  }, []);

  useEffect(() => {
    api.interior
      .styles(selectedRoom)
      .then(res => {
        const list = (res?.styles || []) as StyleOption[];
        setRoomStyles(list);
        setSelectedStyle(list.length > 0 ? list[0].id : '');
      })
      .catch(() => setRoomStyles([]));
  }, [selectedRoom]);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const result = await api.interior.suggest({
        room_type: selectedRoom,
        style: selectedStyle || undefined,
        budget_level: budgetLevel,
        area_sqm: areaSqm,
      });
      setSuggestion(result as Suggestion);
    } catch {
      notify('Failed to load interior design plan', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      handleAnalyze();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [selectedRoom, selectedStyle, budgetLevel, areaSqm]);

  const copyColor = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      notify(`Copied swatch ${hex}`);
    } catch {
      notify(`Color code: ${hex}`, 'info');
    }
  };

  const handleAddToProject = async () => {
    if (!suggestion || !targetProject) return;
    setAddingToBoq(true);
    try {
      await api.costs.create(targetProject, {
        category: 'finishing',
        item: `${capitalizeFirst(suggestion.room_type)} Interior (${capitalizeFirst(suggestion.selected_style)})`,
        quantity: areaSqm,
        unit: 'm2',
        unit_cost_kes: Math.round(suggestion.estimated_cost_kes / Math.max(areaSqm, 1)),
        supplier: suggestion.furniture[0]?.supplier || 'Local Artisans',
        notes: `Palette: ${suggestion.colors.join(', ')}`,
      });
      notify('Interior fit-out estimate added to project BOQ');
    } catch {
      notify('Failed to add interior estimate', 'error');
    } finally {
      setAddingToBoq(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Interior Design</h1>
        <p className="text-surface-500 mt-1 text-sm">
          East African and contemporary room schemes with clickable palettes, local suppliers, and BOQ export.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-surface-200 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="label">Room Type</label>
            <select
              className="select-field text-sm"
              value={selectedRoom}
              onChange={e => setSelectedRoom(e.target.value)}
            >
              {ROOM_TYPES.map(r => <option key={r} value={r}>{capitalizeFirst(r)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Style Direction</label>
            <select
              className="select-field text-sm"
              value={selectedStyle}
              onChange={e => setSelectedStyle(e.target.value)}
            >
              {roomStyles.map(s => (
                <option key={s.id} value={s.id}>{capitalizeFirst(s.name)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Finish Tier</label>
            <select
              className="select-field text-sm"
              value={budgetLevel}
              onChange={e => setBudgetLevel(e.target.value)}
            >
              <option value="low">Budget (0.7×)</option>
              <option value="mid">Standard (1.0×)</option>
              <option value="high">Premium (1.5×)</option>
            </select>
          </div>
          <div>
            <label className="label">Room Area (m²)</label>
            <input
              type="number"
              min="5"
              className="input-field text-sm font-mono tabular-nums"
              value={areaSqm}
              onChange={e => setAreaSqm(Math.max(5, parseInt(e.target.value, 10) || 20))}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-surface-100">
          <button type="button" className="btn-primary text-sm" onClick={handleAnalyze} disabled={loading}>
            {loading ? 'Updating...' : 'Recalculate Estimate'}
          </button>

          {suggestion && projects.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="select-field text-sm w-56"
                value={targetProject}
                onChange={e => setTargetProject(e.target.value)}
              >
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <button
                type="button"
                className="btn-secondary text-sm whitespace-nowrap shrink-0"
                disabled={addingToBoq}
                onClick={handleAddToProject}
              >
                {addingToBoq ? 'Adding...' : 'Add Estimate to BOQ'}
              </button>
            </div>
          )}
        </div>
      </div>

      {suggestion && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-surface-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-surface-500">
                {capitalizeFirst(suggestion.selected_style)} · {capitalizeFirst(budgetLevel)} tier · {areaSqm} m²
              </div>
              <h2 className="text-xl font-bold text-surface-900 mt-1">
                {capitalizeFirst(suggestion.room_type)} Specification
              </h2>
              <p className="text-sm text-surface-600 mt-1 max-w-2xl">{suggestion.description}</p>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="text-xs text-surface-500">Estimated Fit-Out</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-primary-700 mt-0.5">
                {formatKES(suggestion.estimated_cost_kes)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-surface-200 p-6">
              <h3 className="text-base font-semibold text-surface-900 mb-1">Color Palette</h3>
              <p className="text-xs text-surface-500 mb-4">Click any swatch to copy the hex code.</p>
              <div className="grid grid-cols-5 gap-3">
                {suggestion.colors.map((color, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => copyColor(color)}
                    className="text-center group focus:outline-none"
                  >
                    <div
                      className="w-full aspect-square rounded-lg border border-surface-200 group-hover:scale-105 transition-transform"
                      style={{ backgroundColor: color }}
                    />
                    <div className="text-[11px] text-surface-600 mt-2 font-mono">{color}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-surface-200 p-6">
              <h3 className="text-base font-semibold text-surface-900 mb-4">Recommended Finishes</h3>
              <div className="grid grid-cols-2 gap-3">
                {suggestion.materials.map((material, i) => (
                  <div key={i} className="border border-surface-200 rounded-lg p-3 text-sm font-medium text-surface-800 bg-surface-50">
                    {material}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h3 className="text-base font-semibold text-surface-900 mb-4">Local Furniture & Fixtures</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suggestion.furniture.map((item, i) => (
                <div key={i} className="border border-surface-200 rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <h4 className="font-semibold text-surface-900">{item.name}</h4>
                    <p className="text-sm text-surface-500 mt-1">{item.description}</p>
                  </div>
                  <div className="flex items-end justify-between mt-4 pt-3 border-t border-surface-100">
                    <div>
                      <div className="text-xs text-surface-400">Price Range</div>
                      <div className="font-mono text-sm font-semibold text-primary-700">{item.price_range}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-surface-400">Supplier</div>
                      <div className="text-xs font-medium text-surface-700">{item.supplier}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-surface-200 p-6">
            <h3 className="text-base font-semibold text-surface-900 mb-3">Design Notes for Kenya</h3>
            <ul className="space-y-2 text-sm text-surface-600 list-disc pl-5">
              {suggestion.tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
