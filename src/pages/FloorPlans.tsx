import { useState, useEffect } from 'react';
import { api } from '../utils/api';

interface Room {
  id: string;
  name: string;
  type: string;
  width_m: number;
  length_m: number;
  area_sqm: number;
  x: number;
  y: number;
  color: string;
}

interface FloorPlan {
  id: string;
  project_id: string;
  floor_number: number;
  name: string;
  rooms: Room[];
  total_area_sqm: number;
}

interface Project {
  id: string;
  name: string;
  total_area_sqm: number;
  num_floors: number;
}

const ROOM_COLORS: Record<string, string> = {
  bedroom: '#E8D5F5', bathroom: '#D5E8F5', kitchen: '#F5E8D5',
  living: '#D5F5E8', dining: '#F5D5D5', hallway: '#F0F0F0',
  office: '#D5D5F5', storage: '#E0E0E0', master_bedroom: '#D0C0F0',
  balcony: '#C0F0C0', garage: '#E0D0C0', laundry: '#C0E0F0',
  study: '#F0E0C0', guest_room: '#F0D0E0',
};

const ROOM_TYPES = ['bedroom', 'bathroom', 'kitchen', 'living', 'dining', 'office', 'storage', 'hallway', 'master_bedroom', 'balcony', 'laundry', 'study', 'guest_room'];

export default function FloorPlans() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [floorPlans, setFloorPlans] = useState<FloorPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<FloorPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCreatePlan, setShowCreatePlan] = useState(false);
  const [newPlanName, setNewPlanName] = useState('Ground Floor');
  const [newPlanFloor, setNewPlanFloor] = useState(1);

  useEffect(() => {
    api.projects.list().then(p => {
      const list = p as Project[];
      setProjects(list);
      if (list.length > 0) setSelectedProject(list[0].id);
    }).catch(err => setError('Failed to load projects'));
  }, []);

  useEffect(() => {
    if (selectedProject) {
      setLoading(true);
      setError(null);
      api.floorPlans.list(selectedProject)
        .then(plans => setFloorPlans(plans as FloorPlan[]))
        .catch(err => setError('Failed to load floor plans'))
        .finally(() => setLoading(false));
    }
  }, [selectedProject]);

  const createPlan = async () => {
    if (!selectedProject) return;
    setSaving(true);
    try {
      const plan = await api.floorPlans.create(selectedProject, {
        name: newPlanName,
        floor_number: newPlanFloor,
        rooms: [],
        total_area_sqm: 0,
      });
      setFloorPlans(prev => [...prev, plan as FloorPlan]);
      setShowCreatePlan(false);
      setNewPlanName('Ground Floor');
      setNewPlanFloor(1);
    } catch (err) {
      setError('Failed to create floor plan');
    } finally {
      setSaving(false);
    }
  };

  const addRoom = (plan: FloorPlan) => {
    const newRoom: Room = {
      id: `room-${Date.now()}`,
      name: `New Room`,
      type: 'bedroom',
      width_m: 3,
      length_m: 3,
      area_sqm: 9,
      x: Math.random() * 500,
      y: Math.random() * 300,
      color: ROOM_COLORS.bedroom,
    };
    const updatedRooms = [...plan.rooms, newRoom];
    updatePlan(plan, updatedRooms);
  };

  const removeRoom = (plan: FloorPlan, roomId: string) => {
    const updatedRooms = plan.rooms.filter(r => r.id !== roomId);
    updatePlan(plan, updatedRooms);
  };

  const updateRoom = (plan: FloorPlan, roomId: string, updates: Partial<Room>) => {
    const updatedRooms = plan.rooms.map(r => {
      if (r.id !== roomId) return r;
      const updated = { ...r, ...updates };
      updated.area_sqm = updated.width_m * updated.length_m;
      if (updates.type) updated.color = ROOM_COLORS[updates.type] || '#E0E0E0';
      return updated;
    });
    updatePlan(plan, updatedRooms);
  };

  const updatePlan = async (plan: FloorPlan, rooms: Room[]) => {
    const totalArea = rooms.reduce((sum, r) => sum + r.area_sqm, 0);
    const prevRooms = plan.rooms;
    setFloorPlans(prev => prev.map(p =>
      p.id === plan.id ? { ...p, rooms, total_area_sqm: totalArea } : p
    ));
    if (selectedPlan?.id === plan.id) {
      setSelectedPlan({ ...plan, rooms, total_area_sqm: totalArea });
    }
    try {
      await api.floorPlans.update(plan.id, { rooms, total_area_sqm: totalArea });
    } catch (err) {
      setFloorPlans(prev => prev.map(p =>
        p.id === plan.id ? { ...p, rooms: prevRooms } : p
      ));
      setError('Failed to save changes');
    }
  };

  const selectedProjectData = projects.find(p => p.id === selectedProject);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-surface-900">Floor Plans</h1>
          <p className="text-surface-500 mt-1">Design and visualize building layouts</p>
        </div>
        <button
          className="btn-primary"
          disabled={!selectedProject}
          onClick={() => setShowCreatePlan(true)}
        >
          + New Floor Plan
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
          <button className="ml-2 font-medium" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Project Selector */}
      <div className="flex gap-4 items-center">
        <select className="select-field w-72" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
          <option value="">Select a project</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-6">
          {[1, 2].map(i => <div key={i} className="card h-96 animate-pulse bg-surface-100" />)}
        </div>
      ) : floorPlans.length === 0 ? (
        <div className="card text-center py-16">
          <div className="text-4xl mb-4">🏗️</div>
          <h3 className="text-lg font-semibold text-surface-700">No Floor Plans Yet</h3>
          <p className="text-surface-500 mt-2 mb-4">Create a floor plan for your selected project</p>
          <button
            className="btn-primary"
            disabled={!selectedProject}
            onClick={() => setShowCreatePlan(true)}
          >
            + Create Floor Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Floor Plans List */}
          <div className="space-y-4">
            <h3 className="font-semibold text-surface-700">Floor Plans</h3>
            {floorPlans.map(plan => (
              <div
                key={plan.id}
                className={`card-hover ${selectedPlan?.id === plan.id ? 'ring-2 ring-primary-500' : ''}`}
                onClick={() => setSelectedPlan(plan)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">{plan.name}</h4>
                    <p className="text-xs text-surface-400">Floor {plan.floor_number} • {plan.rooms.length} rooms</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-primary-600">{plan.total_area_sqm.toFixed(1)} m²</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Floor Plan Canvas */}
          <div className="xl:col-span-2">
            {selectedPlan ? (
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-surface-800">{selectedPlan.name}</h3>
                  <button className="btn-primary text-sm" onClick={() => addRoom(selectedPlan)}>+ Add Room</button>
                </div>

                {/* Canvas */}
                <div className="relative bg-surface-50 border-2 border-dashed border-surface-300 rounded-xl overflow-hidden" style={{ height: '400px' }}>
                  {selectedPlan.rooms.length === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center text-surface-400">
                      Click "Add Room" to start designing
                    </div>
                  ) : (
                    <svg viewBox="0 0 800 500" className="w-full h-full">
                      <defs>
                        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.5" />
                        </pattern>
                      </defs>
                      <rect width="800" height="500" fill="url(#grid)" />

                      {selectedPlan.rooms.map((room, i) => {
                        const scale = 25;
                        const w = room.width_m * scale;
                        const h = room.length_m * scale;
                        const cols = Math.ceil(Math.sqrt(selectedPlan.rooms.length));
                        const row = Math.floor(i / cols);
                        const col = i % cols;
                        const gap = 8;
                        const baseX = 30 + col * (w + gap + 80);
                        const baseY = 30 + row * (h + gap + 50);

                        return (
                          <g key={room.id}>
                            <rect x={baseX} y={baseY} width={w} height={h} fill={room.color} stroke="#94a3b8" strokeWidth="1.5" rx="4" />
                            <text x={baseX + w / 2} y={baseY + h / 2 - 8} textAnchor="middle" fontSize="11" fill="#334155">{room.name}</text>
                            <text x={baseX + w / 2} y={baseY + h / 2 + 6} textAnchor="middle" fontSize="9" fill="#64748b">{room.width_m}×{room.length_m}m ({room.area_sqm.toFixed(1)}m²)</text>
                            <text x={baseX + w / 2} y={baseY + h / 2 + 18} textAnchor="middle" fontSize="8" fill="#94a3b8">{room.type.replace(/_/g, ' ')}</text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>

                {/* Room List */}
                <div className="mt-4">
                  <h4 className="font-medium text-surface-700 mb-3">Rooms ({selectedPlan.rooms.length})</h4>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>Room</th>
                          <th>Type</th>
                          <th>Width (m)</th>
                          <th>Length (m)</th>
                          <th>Area (m²)</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedPlan.rooms.map(room => (
                          <tr key={room.id}>
                            <td>
                              <div className="flex items-center gap-2">
                                <div className="w-4 h-4 rounded" style={{ backgroundColor: room.color }} />
                                <input
                                  className="input-field text-sm py-1 px-2"
                                  value={room.name}
                                  onChange={e => updateRoom(selectedPlan, room.id, { name: e.target.value })}
                                />
                              </div>
                            </td>
                            <td>
                              <select
                                className="select-field text-sm py-1"
                                value={room.type}
                                onChange={e => updateRoom(selectedPlan, room.id, { type: e.target.value })}
                              >
                                {ROOM_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
                              </select>
                            </td>
                            <td>
                              <input type="number" step="0.5" className="input-field text-sm py-1 px-2 w-20"
                                value={room.width_m}
                                onChange={e => updateRoom(selectedPlan, room.id, { width_m: parseFloat(e.target.value) || 1 })} />
                            </td>
                            <td>
                              <input type="number" step="0.5" className="input-field text-sm py-1 px-2 w-20"
                                value={room.length_m}
                                onChange={e => updateRoom(selectedPlan, room.id, { length_m: parseFloat(e.target.value) || 1 })} />
                            </td>
                            <td className="font-medium">{room.area_sqm.toFixed(1)}</td>
                            <td>
                              <button className="text-red-400 hover:text-red-600 text-sm" onClick={() => removeRoom(selectedPlan, room.id)}>
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card text-center py-16">
                <p className="text-surface-500">Select a floor plan to view details</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Floor Plan Modal */}
      {showCreatePlan && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-xl font-bold">New Floor Plan</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="label">Floor Plan Name</label>
                <input className="input-field" value={newPlanName} onChange={e => setNewPlanName(e.target.value)} placeholder="e.g., Ground Floor" />
              </div>
              <div>
                <label className="label">Floor Number</label>
                <input type="number" className="input-field" min="1" value={newPlanFloor} onChange={e => setNewPlanFloor(parseInt(e.target.value) || 1)} />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button className="btn-secondary" onClick={() => setShowCreatePlan(false)}>Cancel</button>
                <button className="btn-primary" disabled={saving} onClick={createPlan}>
                  {saving ? 'Creating...' : 'Create Floor Plan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
