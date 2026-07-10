const BASE = import.meta.env.DEV ? 'http://localhost:8787/api' : '/api';

async function fetchJson<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, { headers: { 'Content-Type': 'application/json' }, ...opts });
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
  },
  costs: {
    list: (pid: string) => fetchJson<any[]>(`/costs/project/${pid}`),
    create: (pid: string, data: any) => fetchJson<any>(`/costs/project/${pid}`, { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: string) => fetchJson<void>(`/costs/${id}`, { method: 'DELETE' }),
    summary: (pid: string) => fetchJson<any>(`/costs/summary/${pid}`),
  },
  materials: {
    list: (params?: { category?: string; search?: string }) => {
      const q = new URLSearchParams();
      if (params?.category) q.set('category', params.category);
      if (params?.search) q.set('search', params.search);
      const qs = q.toString();
      return fetchJson<any[]>(`/materials${qs ? `?${qs}` : ''}`);
    },
    categories: () => fetchJson<string[]>('/materials/categories'),
    optimize: (pid: string) => fetchJson<any>(`/materials/optimize/${pid}`),
  },
  structural: {
    list: (pid: string) => fetchJson<any[]>(`/structural/project/${pid}`),
    analyze: (pid: string) => fetchJson<any>(`/structural/analyze/${pid}`),
  },
  energy: { analyze: (data: any) => fetchJson<any>('/energy/analyze', { method: 'POST', body: JSON.stringify(data) }) },
  interior: {
    suggest: (data: any) => fetchJson<any>('/interior/suggest', { method: 'POST', body: JSON.stringify(data) }),
    styles: (rt: string) => fetchJson<any>(`/interior/styles/${rt}`),
  },
  counties: { list: () => fetchJson<any[]>('/counties') },
};
