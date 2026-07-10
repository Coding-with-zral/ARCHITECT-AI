import { useState } from 'react';
import { api } from '../utils/api';
import { formatKES, capitalizeFirst } from '../utils/formatters';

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

const ROOM_TYPES = ['living', 'bedroom', 'kitchen', 'bathroom'];

export default function InteriorDesign() {
  const [selectedRoom, setSelectedRoom] = useState('living');
  const [selectedStyle, setSelectedStyle] = useState('');
  const [budgetLevel, setBudgetLevel] = useState('mid');
  const [areaSqm, setAreaSqm] = useState(25);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [loading, setLoading] = useState(false);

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
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-surface-900">Interior Design</h1>
        <p className="text-surface-500 mt-1">Get AI-powered interior design suggestions for your rooms</p>
      </div>

      {/* Input Panel */}
      <div className="card">
        <h3 className="font-semibold text-surface-800 mb-4">Design Parameters</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="label">Room Type</label>
            <select className="select-field" value={selectedRoom} onChange={e => { setSelectedRoom(e.target.value); setSelectedStyle(''); }}>
              {ROOM_TYPES.map(r => <option key={r} value={r}>{capitalizeFirst(r)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Style (optional)</label>
            <select className="select-field" value={selectedStyle} onChange={e => setSelectedStyle(e.target.value)}>
              <option value="">Auto-select best</option>
              {suggestion?.available_styles?.map(s => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              )) || (
                <>
                  <option value="modern_minimalist">Modern Minimalist</option>
                  <option value="swahili_contemporary">Swahili Contemporary</option>
                  <option value="afro_modern">Afro Modern</option>
                  <option value="tropical_retreat">Tropical Retreat</option>
                  <option value="modern_luxury">Modern Luxury</option>
                  <option value="modern_galley">Modern Galley</option>
                  <option value="spa_inspired">Spa Inspired</option>
                </>
              )}
            </select>
          </div>
          <div>
            <label className="label">Budget Level</label>
            <select className="select-field" value={budgetLevel} onChange={e => setBudgetLevel(e.target.value)}>
              <option value="low">Budget</option>
              <option value="mid">Standard</option>
              <option value="high">Premium</option>
            </select>
          </div>
          <div>
            <label className="label">Room Area (m²)</label>
            <input type="number" className="input-field" value={areaSqm} onChange={e => setAreaSqm(parseInt(e.target.value) || 20)} />
          </div>
        </div>
        <button className="btn-primary mt-4" onClick={handleAnalyze} disabled={loading}>
          {loading ? 'Analyzing...' : '🎨 Get Design Suggestions'}
        </button>
      </div>

      {/* Results */}
      {suggestion && (
        <div className="space-y-6">
          {/* Style Overview */}
          <div className="card bg-gradient-to-br from-purple-50 to-pink-50">
            <div className="flex items-start justify-between">
              <div>
                <div className="badge bg-purple-100 text-purple-700 mb-2">{suggestion.selected_style.replace(/_/g, ' ')}</div>
                <h3 className="text-xl font-bold text-surface-900">{capitalizeFirst(suggestion.room_type)} Design</h3>
                <p className="text-surface-600 mt-2">{suggestion.description}</p>
              </div>
              <div className="text-right">
                <div className="text-xs text-surface-500">Estimated Cost</div>
                <div className="text-3xl font-bold text-purple-600">{formatKES(suggestion.estimated_cost_kes)}</div>
              </div>
            </div>
          </div>

          {/* Color Palette */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Color Palette</h3>
            <div className="flex gap-3">
              {suggestion.colors.map((color, i) => (
                <div key={i} className="text-center">
                  <div className="w-16 h-16 rounded-xl shadow-md border border-surface-200" style={{ backgroundColor: color }} />
                  <div className="text-xs text-surface-400 mt-2 font-mono">{color}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Materials */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Recommended Materials</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {suggestion.materials.map((material, i) => (
                <div key={i} className="bg-surface-50 rounded-lg p-3 text-center">
                  <div className="text-sm font-medium text-surface-700">{material}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Furniture */}
          <div className="card">
            <h3 className="font-semibold text-surface-800 mb-4">Furniture Suggestions</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suggestion.furniture.map((item, i) => (
                <div key={i} className="border border-surface-200 rounded-xl p-4">
                  <h4 className="font-medium text-surface-900">{item.name}</h4>
                  <p className="text-sm text-surface-500 mt-1">{item.description}</p>
                  <div className="flex items-center justify-between mt-3">
                    <div>
                      <div className="text-xs text-surface-400">Price Range</div>
                      <div className="font-semibold text-primary-600">{item.price_range}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-surface-400">Supplier</div>
                      <div className="text-sm text-surface-600">{item.supplier}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tips */}
          <div className="card bg-green-50">
            <h3 className="font-semibold text-surface-800 mb-3">Kenya-Specific Tips</h3>
            <ul className="space-y-2">
              {suggestion.tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-surface-600">
                  <span className="text-green-500 mt-0.5">✓</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
