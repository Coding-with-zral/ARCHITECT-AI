import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../utils/api';
import { capitalizeFirst } from '../utils/formatters';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/Toast';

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
  num_bedrooms: number;
  num_bathrooms: number;
  project_type: string;
}

const SCALE = 28; // px per meter
const CANVAS_W = 840;
const CANVAS_H = 520;

const ROOM_COLORS: Record<string, string> = {
  bedroom: '#E0E7FF',
  bathroom: '#CFFAFE',
  kitchen: '#FFEDD5',
  living: '#DCFCE7',
  dining: '#FEE2E2',
  hallway: '#F1F5F9',
  office: '#EDE9FE',
  storage: '#E2E8F0',
  master_bedroom: '#C7D2FE',
  balcony: '#D1FAE5',
  garage: '#E7E5E4',
  laundry: '#BAE6FD',
  study: '#FEF3C7',
  guest_room: '#FCE7F3',
};

const ROOM_TYPES = Object.keys(ROOM_COLORS);

function snapToGrid(value: number, step = 14): number {
  return Math.max(20, Math.round(value / step) * step);
}

function generateAutoLayout(project: Project | undefined): Room[] {
  const isResidential = !project || project.project_type === 'residential' || project.project_type === 'mixed_use';
  const beds = Math.min(Math.max(project?.num_bedrooms || 3, 1), 5);
  const baths = Math.min(Math.max(project?.num_bathrooms || 2, 1), 3);

  const blueprint: { name: string; type: string; w: number; l: number }[] = isResidential
    ? [
        { name: 'Living Room', type: 'living', w: 6, l: 4.5 },
        { name: 'Dining Area', type: 'dining', w: 4, l: 4.5 },
        { name: 'Kitchen', type: 'kitchen', w: 4, l: 3.5 },
        { name: 'Master Bedroom', type: 'master_bedroom', w: 5, l: 4 },
        ...Array.from({ length: Math.max(beds - 1, 0) }, (_, i) => ({
          name: `Bedroom ${i + 2}`,
          type: 'bedroom',
          w: 3.5,
          l: 3.5,
        })),
        ...Array.from({ length: baths }, (_, i) => ({
          name: `Bathroom ${i + 1}`,
          type: 'bathroom',
          w: 2.5,
          l: 2.5,
        })),
        { name: 'Balcony', type: 'balcony', w: 4, l: 2 },
      ]
    : [
        { name: 'Reception & Lobby', type: 'living', w: 6, l: 4 },
        { name: 'Main Workspace', type: 'office', w: 7, l: 5 },
        { name: 'Meeting Room', type: 'study', w: 4.5, l: 4 },
        { name: 'Manager Office', type: 'office', w: 4, l: 3.5 },
        { name: 'Kitchenette', type: 'kitchen', w: 3, l: 3 },
        { name: 'Restrooms', type: 'bathroom', w: 3, l: 3 },
        { name: 'Storage', type: 'storage', w: 3.5, l: 2.5 },
      ];

  let curX = 28;
  let curY = 28;
  let rowMaxH = 0;

  return blueprint.map((spec, idx) => {
    const pxW = spec.w * SCALE;
    const pxH = spec.l * SCALE;
    if (curX + pxW > CANVAS_W - 28) {
      curX = 28;
      curY += rowMaxH + 14;
      rowMaxH = 0;
    }
    const room: Room = {
      id: `room-${Date.now()}-${idx}`,
      name: spec.name,
      type: spec.type,
      width_m: spec.w,
      length_m: spec.l,
      area_sqm: spec.w * spec.l,
      x: curX,
      y: Math.min(curY, CANVAS_H - pxH - 14),
      color: ROOM_COLORS[spec.type] || '#E2E8F0',
    };
    curX += pxW + 14;
    rowMaxH = Math.max(rowMaxH, pxH);
    return room;
  });
}

export default function FloorPlans() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [floorPlans, setFloorPlans] = useState<FloorPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<FloorPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCreatePlan, setShowCreatePlan] = useState(false);
  const [deletePlanTarget, setDeletePlanTarget] = useState<FloorPlan | null>(null);
  const [newPlanName, setNewPlanName] = useState('Ground Floor');
  const [newPlanFloor, setNewPlanFloor] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [dragging, setDragging] = useState<{ roomId: string; offsetX: number; offsetY: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    api.projects
      .list()
      .then(p => {
        const list = p as Project[];
        setProjects(list);
        const qp = searchParams.get('project');
        if (qp && list.some(item => item.id === qp)) {
          setSelectedProject(qp);
        } else if (list.length > 0) {
          setSelectedProject(list[0].id);
        }
      })
      .catch(() => setError('Failed to load projects'));
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    setLoading(true);
    setError(null);
    api.floorPlans
      .list(selectedProject)
      .then(plans => {
        const list = plans as FloorPlan[];
        setFloorPlans(list);
        setSelectedPlan(list.length > 0 ? list[0] : null);
      })
      .catch(() => setError('Failed to load floor plans'))
      .finally(() => setLoading(false));
  }, [selectedProject]);

  const handleProjectChange = (pid: string) => {
    setSelectedProject(pid);
    const next = new URLSearchParams(searchParams);
    if (pid) next.set('project', pid);
    else next.delete('project');
    setSearchParams(next, { replace: true });
  };

  const createPlan = async () => {
    if (!selectedProject) return;
    setSaving(true);
    try {
      const plan = (await api.floorPlans.create(selectedProject, {
        name: newPlanName,
        floor_number: newPlanFloor,
        rooms: [],
        total_area_sqm: 0,
      })) as FloorPlan;
      setFloorPlans(prev => [...prev, plan]);
      setSelectedPlan(plan);
      setShowCreatePlan(false);
      setNewPlanName('Ground Floor');
      setNewPlanFloor(floorPlans.length + 2);
      notify(`Created "${plan.name}"`);
    } catch {
      setError('Failed to create floor plan');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!deletePlanTarget) return;
    try {
      await api.floorPlans.delete(deletePlanTarget.id);
      const remaining = floorPlans.filter(p => p.id !== deletePlanTarget.id);
      setFloorPlans(remaining);
      if (selectedPlan?.id === deletePlanTarget.id) {
        setSelectedPlan(remaining.length > 0 ? remaining[0] : null);
      }
      notify(`Deleted "${deletePlanTarget.name}"`);
    } catch {
      setError('Failed to delete floor plan');
    } finally {
      setDeletePlanTarget(null);
    }
  };

  const persistRooms = async (plan: FloorPlan, rooms: Room[]) => {
    const totalArea = Math.round(rooms.reduce((sum, r) => sum + r.area_sqm, 0) * 10) / 10;
    const updatedPlan = { ...plan, rooms, total_area_sqm: totalArea };
    setFloorPlans(prev => prev.map(p => (p.id === plan.id ? updatedPlan : p)));
    setSelectedPlan(updatedPlan);
    try {
      await api.floorPlans.update(plan.id, { rooms, total_area_sqm: totalArea });
    } catch {
      setError('Failed to save floor plan changes');
    }
  };

  const addRoom = (plan: FloorPlan) => {
    const count = plan.rooms.length;
    const newRoom: Room = {
      id: `room-${Date.now()}`,
      name: `Room ${count + 1}`,
      type: 'bedroom',
      width_m: 3.5,
      length_m: 3.5,
      area_sqm: 12.25,
      x: snapToGrid(42 + (count % 4) * 140),
      y: snapToGrid(42 + Math.floor(count / 4) * 120),
      color: ROOM_COLORS.bedroom,
    };
    persistRooms(plan, [...plan.rooms, newRoom]);
  };

  const handleAutoLayout = (plan: FloorPlan) => {
    const proj = projects.find(p => p.id === selectedProject);
    const generated = generateAutoLayout(proj);
    persistRooms(plan, generated);
    notify('Generated architectural room layout — drag rooms to fine-tune');
  };

  const removeRoom = (plan: FloorPlan, roomId: string) => {
    persistRooms(plan, plan.rooms.filter(r => r.id !== roomId));
  };

  const updateRoom = (plan: FloorPlan, roomId: string, updates: Partial<Room>) => {
    const updatedRooms = plan.rooms.map(r => {
      if (r.id !== roomId) return r;
      const next = { ...r, ...updates };
      next.area_sqm = Math.round(next.width_m * next.length_m * 100) / 100;
      if (updates.type) next.color = ROOM_COLORS[updates.type] || '#E2E8F0';
      return next;
    });
    persistRooms(plan, updatedRooms);
  };

  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent, room: Room) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgCoords(e.clientX, e.clientY);
    const rx = room.x || 28;
    const ry = room.y || 28;
    setDragging({ roomId: room.id, offsetX: pt.x - rx, offsetY: pt.y - ry });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !selectedPlan) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    const newX = Math.max(8, Math.min(CANVAS_W - 60, pt.x - dragging.offsetX));
    const newY = Math.max(8, Math.min(CANVAS_H - 60, pt.y - dragging.offsetY));
    const nextRooms = selectedPlan.rooms.map(r =>
      r.id === dragging.roomId ? { ...r, x: newX, y: newY } : r
    );
    const updated = { ...selectedPlan, rooms: nextRooms };
    setSelectedPlan(updated);
    setFloorPlans(prev => prev.map(p => (p.id === updated.id ? updated : p)));
  };

  const handlePointerUp = () => {
    if (!dragging || !selectedPlan) return;
    const snappedRooms = selectedPlan.rooms.map(r =>
      r.id === dragging.roomId ? { ...r, x: snapToGrid(r.x), y: snapToGrid(r.y) } : r
    );
    setDragging(null);
    persistRooms(selectedPlan, snappedRooms);
  };

  const handleExportSvg = () => {
    if (!svgRef.current || !selectedPlan) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedPlan.name.toLowerCase().replace(/\s+/g, '-')}-blueprint.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('Blueprint SVG exported');
  };

  const selectedProjectData = projects.find(p => p.id === selectedProject);
  const targetFloorArea = selectedProjectData
    ? Math.round((selectedProjectData.total_area_sqm / Math.max(selectedProjectData.num_floors, 1)) * 10) / 10
    : 0;
  const assignedArea = selectedPlan ? selectedPlan.rooms.reduce((s, r) => s + r.area_sqm, 0) : 0;
  const areaPct = targetFloorArea > 0 ? Math.min(100, Math.round((assignedArea / targetFloorArea) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-surface-900 tracking-tight">Floor Plans</h1>
          <p className="text-surface-500 mt-1 text-sm">
            Drag rooms on the blueprint grid, auto-generate layouts, and export architectural SVGs.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary text-sm self-start sm:self-auto whitespace-nowrap shrink-0"
          disabled={!selectedProject}
          onClick={() => {
            setNewPlanFloor(floorPlans.length + 1);
            setNewPlanName(floorPlans.length === 0 ? 'Ground Floor' : `Floor ${floorPlans.length + 1}`);
            setShowCreatePlan(true);
          }}
        >
          New Floor Plan
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
          <span>{error}</span>
          <button type="button" className="font-medium underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center">
        <select
          className="select-field text-sm sm:w-80"
          value={selectedProject}
          onChange={e => handleProjectChange(e.target.value)}
        >
          <option value="">Select a project</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {selectedProjectData && (
          <span className="text-xs text-surface-500 font-mono tabular-nums">
            Target: {selectedProjectData.total_area_sqm.toLocaleString()} m² across {selectedProjectData.num_floors}{' '}
            {selectedProjectData.num_floors === 1 ? 'floor' : 'floors'}
          </span>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="h-64 rounded-xl bg-surface-200 animate-pulse" />
          <div className="xl:col-span-2 h-96 rounded-xl bg-surface-200 animate-pulse" />
        </div>
      ) : floorPlans.length === 0 ? (
        <div className="bg-white rounded-xl border border-surface-200 text-center py-16 px-6">
          <h3 className="text-base font-semibold text-surface-900">No Floor Plans Yet</h3>
          <p className="text-sm text-surface-500 mt-1 mb-5">Create a floor plan for this project to start laying out rooms.</p>
          <button type="button" className="btn-primary text-sm" disabled={!selectedProject} onClick={() => setShowCreatePlan(true)}>
            Create Floor Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          {/* Floor Plan Selector List */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-surface-700">Floors ({floorPlans.length})</h2>
            {floorPlans.map(plan => (
              <div
                key={plan.id}
                onClick={() => setSelectedPlan(plan)}
                className={`bg-white rounded-xl border p-4 cursor-pointer transition-colors ${
                  selectedPlan?.id === plan.id
                    ? 'border-primary-600 ring-1 ring-primary-600'
                    : 'border-surface-200 hover:border-surface-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-surface-900 truncate">{plan.name}</h3>
                    <p className="text-xs text-surface-500 mt-0.5">
                      Floor {plan.floor_number} · {plan.rooms.length} {plan.rooms.length === 1 ? 'room' : 'rooms'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono tabular-nums font-semibold text-primary-700">
                      {plan.total_area_sqm.toFixed(1)} m²
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setDeletePlanTarget(plan);
                  }}
                  className="mt-3 text-xs text-red-600 hover:text-red-700 font-medium"
                >
                  Delete floor
                </button>
              </div>
            ))}
          </div>

          {/* Interactive Blueprint Canvas */}
          <div className="xl:col-span-3 space-y-6">
            {selectedPlan ? (
              <div className="bg-white rounded-xl border border-surface-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-surface-900">{selectedPlan.name}</h2>
                    {targetFloorArea > 0 && (
                      <div className="flex items-center gap-3 mt-1">
                        <div className="w-32 h-1.5 bg-surface-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${assignedArea > targetFloorArea ? 'bg-amber-500' : 'bg-primary-600'}`}
                            style={{ width: `${areaPct}%` }}
                          />
                        </div>
                        <span className="text-xs text-surface-500 font-mono tabular-nums">
                          {assignedArea.toFixed(1)} / {targetFloorArea} m² target
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap shrink-0"
                      onClick={() => setShowGrid(g => !g)}
                    >
                      {showGrid ? 'Hide Grid' : 'Show Grid'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap shrink-0"
                      onClick={() => handleAutoLayout(selectedPlan)}
                    >
                      Auto-Layout
                    </button>
                    <button
                      type="button"
                      className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap shrink-0"
                      disabled={selectedPlan.rooms.length === 0}
                      onClick={handleExportSvg}
                    >
                      Export SVG
                    </button>
                    <button
                      type="button"
                      className="btn-primary text-xs py-1.5 px-3 whitespace-nowrap shrink-0"
                      onClick={() => addRoom(selectedPlan)}
                    >
                      Add Room
                    </button>
                  </div>
                </div>

                {/* SVG Blueprint */}
                <div className="relative bg-surface-50 border border-surface-200 rounded-lg overflow-hidden select-none">
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                    className="w-full h-[380px] sm:h-[440px] touch-none"
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                  >
                    <defs>
                      <pattern id="fp-grid-minor" width="14" height="14" patternUnits="userSpaceOnUse">
                        <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#e2e8f0" strokeWidth="0.5" />
                      </pattern>
                      <pattern id="fp-grid-major" width="56" height="56" patternUnits="userSpaceOnUse">
                        <rect width="56" height="56" fill="url(#fp-grid-minor)" />
                        <path d="M 56 0 L 0 0 0 56" fill="none" stroke="#cbd5e1" strokeWidth="0.8" />
                      </pattern>
                    </defs>
                    <rect width={CANVAS_W} height={CANVAS_H} fill={showGrid ? 'url(#fp-grid-major)' : '#ffffff'} />

                    {selectedPlan.rooms.length === 0 ? (
                      <text x={CANVAS_W / 2} y={CANVAS_H / 2} textAnchor="middle" fontSize="14" fill="#64748b">
                        Click "Auto-Layout" or "Add Room" to start designing this floor
                      </text>
                    ) : (
                      selectedPlan.rooms.map((room, idx) => {
                        const w = Math.max(room.width_m, 1) * SCALE;
                        const h = Math.max(room.length_m, 1) * SCALE;
                        const x = Number.isFinite(room.x) && room.x > 0 ? room.x : 28 + (idx % 4) * 160;
                        const y = Number.isFinite(room.y) && room.y > 0 ? room.y : 28 + Math.floor(idx / 4) * 130;
                        const isDragging = dragging?.roomId === room.id;

                        return (
                          <g
                            key={room.id}
                            className="cursor-grab active:cursor-grabbing"
                            onPointerDown={e => handlePointerDown(e, { ...room, x, y })}
                          >
                            <rect
                              x={x}
                              y={y}
                              width={w}
                              height={h}
                              fill={room.color || '#E2E8F0'}
                              stroke={isDragging ? '#0284c7' : '#475569'}
                              strokeWidth={isDragging ? 2 : 1.5}
                              rx="2"
                            />
                            <text x={x + w / 2} y={y + h / 2 - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0f172a">
                              {room.name}
                            </text>
                            <text x={x + w / 2} y={y + h / 2 + 10} textAnchor="middle" fontSize="9.5" fill="#334155">
                              {room.width_m}m × {room.length_m}m ({room.area_sqm.toFixed(1)} m²)
                            </text>
                          </g>
                        );
                      })
                    )}

                    {/* Scale legend */}
                    <g transform={`translate(${CANVAS_W - 110}, ${CANVAS_H - 22})`}>
                      <line x1="0" y1="6" x2={SCALE * 2} y2="6" stroke="#334155" strokeWidth="1.5" />
                      <line x1="0" y1="2" x2="0" y2="10" stroke="#334155" strokeWidth="1.5" />
                      <line x1={SCALE * 2} y1="2" x2={SCALE * 2} y2="10" stroke="#334155" strokeWidth="1.5" />
                      <text x={SCALE * 2 + 6} y="10" fontSize="9" fill="#475569">2m scale</text>
                    </g>
                  </svg>
                </div>

                {/* Room Schedule Table */}
                <div>
                  <h3 className="text-sm font-semibold text-surface-800 mb-2">
                    Room Schedule ({selectedPlan.rooms.length})
                  </h3>
                  {selectedPlan.rooms.length === 0 ? (
                    <p className="text-xs text-surface-500 py-3">No rooms added to this floor yet.</p>
                  ) : (
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Room</th>
                            <th>Type</th>
                            <th className="text-right">Width (m)</th>
                            <th className="text-right">Length (m)</th>
                            <th className="text-right">Area (m²)</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedPlan.rooms.map(room => (
                            <tr key={room.id}>
                              <td>
                                <div className="flex items-center gap-2">
                                  <span className="w-3 h-3 rounded-sm border border-surface-300 shrink-0" style={{ backgroundColor: room.color }} />
                                  <input
                                    className="input-field text-xs py-1 px-2 min-w-[120px]"
                                    value={room.name}
                                    onChange={e => updateRoom(selectedPlan, room.id, { name: e.target.value })}
                                  />
                                </div>
                              </td>
                              <td>
                                <select
                                  className="select-field text-xs py-1 pr-8 min-w-[130px]"
                                  value={room.type}
                                  onChange={e => updateRoom(selectedPlan, room.id, { type: e.target.value })}
                                >
                                  {ROOM_TYPES.map(t => <option key={t} value={t}>{capitalizeFirst(t)}</option>)}
                                </select>
                              </td>
                              <td className="text-right">
                                <input
                                  type="number"
                                  step="0.5"
                                  min="1"
                                  className="input-field text-xs font-mono tabular-nums py-1 px-2 w-20 ml-auto text-right"
                                  value={room.width_m}
                                  onChange={e => updateRoom(selectedPlan, room.id, { width_m: Math.max(1, parseFloat(e.target.value) || 1) })}
                                />
                              </td>
                              <td className="text-right">
                                <input
                                  type="number"
                                  step="0.5"
                                  min="1"
                                  className="input-field text-xs font-mono tabular-nums py-1 px-2 w-20 ml-auto text-right"
                                  value={room.length_m}
                                  onChange={e => updateRoom(selectedPlan, room.id, { length_m: Math.max(1, parseFloat(e.target.value) || 1) })}
                                />
                              </td>
                              <td className="text-right font-mono tabular-nums font-medium text-surface-900">
                                {room.area_sqm.toFixed(1)}
                              </td>
                              <td className="text-right">
                                <button
                                  type="button"
                                  className="text-red-600 hover:text-red-700 text-xs font-medium"
                                  onClick={() => removeRoom(selectedPlan, room.id)}
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-surface-200 text-center py-16">
                <p className="text-sm text-surface-500">Select a floor plan from the left panel.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Floor Plan Modal */}
      {showCreatePlan && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-surface-200">
              <h2 className="text-lg font-bold text-surface-900">New Floor Plan</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="label">Floor Plan Name</label>
                <input className="input-field text-sm" value={newPlanName} onChange={e => setNewPlanName(e.target.value)} placeholder="e.g., Ground Floor" />
              </div>
              <div>
                <label className="label">Floor Number</label>
                <input type="number" className="input-field text-sm font-mono tabular-nums" min={1} value={newPlanFloor} onChange={e => setNewPlanFloor(parseInt(e.target.value, 10) || 1)} />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" className="btn-secondary text-sm" onClick={() => setShowCreatePlan(false)}>Cancel</button>
                <button type="button" className="btn-primary text-sm" disabled={saving} onClick={createPlan}>
                  {saving ? 'Creating...' : 'Create Floor Plan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletePlanTarget)}
        title="Delete Floor Plan"
        description={`Delete "${deletePlanTarget?.name}" and all rooms inside it?`}
        confirmLabel="Delete Floor"
        onCancel={() => setDeletePlanTarget(null)}
        onConfirm={confirmDeletePlan}
      />
    </div>
  );
}
