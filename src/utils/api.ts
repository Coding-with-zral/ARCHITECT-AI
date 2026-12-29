const BASE = '/api';
let ownerToken = '';

export async function unlockWorkspace(token: string) {
  ownerToken = token;
  try { await fetchJson('/access'); } catch (e) { ownerToken = ''; throw e; }
}
export function lockWorkspace() { ownerToken = ''; }

async function fetchJson<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, { ...opts, cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` } });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error((e as any).error || `HTTP ${res.status}`); }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  projects: {
    list: () => fetchJson<any[]>('/projects'),
    get: (id: string) => fetchJson<any>(`/projects/${id}`),
    create: (data: any) => fetchJson<any>('/projects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => fetchJson<any>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => fetchJson<void>(`/projects/${id}`, { method: 'DELETE' }),
    stats: () => fetchJson<any>('/projects/stats'),
  },
  floorPlans: {
    list: (pid: string) => fetchJson<any[]>(`/floorplans/project/${pid}`),
    create: (pid: string, data: any) => fetchJson<any>(`/floorplans/project/${pid}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => fetchJson<any>(`/floorplans/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => fetchJson<void>(`/floorplans/${id}`, { method: 'DELETE' }),
  },
  costs: {
    list: (pid: string) => fetchJson<any[]>(`/costs/project/${pid}`),
    create: (pid: string, data: any) => fetchJson<any>(`/costs/project/${pid}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => fetchJson<any>(`/costs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => fetchJson<void>(`/costs/${id}`, { method: 'DELETE' }),
    summary: (pid: string) => fetchJson<any>(`/costs/summary/${pid}`),
  },
  materials: {
    list: (params?: { category?: string; search?: string; eco?: boolean; in_stock?: boolean }) => {
      const q = new URLSearchParams();
      if (params?.category) q.set('category', params.category);
      if (params?.search) q.set('search', params.search);
      if (params?.eco) q.set('eco', '1');
      if (params?.in_stock) q.set('in_stock', '1');
      const qs = q.toString();
      return fetchJson<any[]>(`/materials${qs ? `?${qs}` : ''}`);
    },
    create: (data: any) => fetchJson<any>('/materials', { method: 'POST', body: JSON.stringify(data) }),
    categories: () => fetchJson<string[]>('/materials/categories'),
    optimize: (pid: string) => fetchJson<any>(`/materials/optimize/${pid}`),
  },
  structural: {
    list: (pid: string) => fetchJson<any[]>(`/structural/project/${pid}`),
    analyze: (pid: string) => fetchJson<any>(`/structural/analyze/${pid}`),
    create: (pid: string, data: any) => fetchJson<any>(`/structural/project/${pid}`, { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: string) => fetchJson<void>(`/structural/${id}`, { method: 'DELETE' }),
  },
  energy: { analyze: (data: any) => fetchJson<any>('/energy/analyze', { method: 'POST', body: JSON.stringify(data) }) },
  interior: {
    suggest: (data: any) => fetchJson<any>('/interior/suggest', { method: 'POST', body: JSON.stringify(data) }),
    styles: (rt: string) => fetchJson<any>(`/interior/styles/${rt}`),
  },
  counties: { list: () => fetchJson<any[]>('/counties') },
  insights: {
    summary: () => fetchJson<any>('/insights'),
    recalculate: (payload: { project_id: string; confirm_replace: true; include_costs?: boolean; include_plans?: boolean }) =>
      fetchJson<any>('/insights/recalculate', { method: 'POST', body: JSON.stringify(payload) }),
  },
};
