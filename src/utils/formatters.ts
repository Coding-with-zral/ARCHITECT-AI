export function formatKES(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-KE').format(num);
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    draft: 'bg-surface-100 text-surface-600',
    in_progress: 'bg-blue-100 text-blue-700',
    review: 'bg-yellow-100 text-yellow-700',
    approved: 'bg-green-100 text-green-700',
    construction: 'bg-purple-100 text-purple-700',
    completed: 'bg-emerald-100 text-emerald-700',
  };
  return colors[status] || 'bg-surface-100 text-surface-600';
}

export function getEnergyRatingColor(rating: string): string {
  const colors: Record<string, string> = {
    'A+': 'bg-green-500 text-white',
    A: 'bg-green-400 text-white',
    B: 'bg-lime-400 text-white',
    C: 'bg-yellow-400 text-white',
    D: 'bg-orange-400 text-white',
    E: 'bg-red-400 text-white',
  };
  return colors[rating] || 'bg-surface-400 text-white';
}

export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    critical: 'bg-red-100 text-red-700 border-red-300',
    high: 'bg-orange-100 text-orange-700 border-orange-300',
    medium: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    low: 'bg-green-100 text-green-700 border-green-300',
  };
  return colors[priority] || 'bg-surface-100 text-surface-600';
}

export function capitalizeFirst(str: string): string {
  return str.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

export function getProjectTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    residential: '🏠',
    commercial: '🏢',
    industrial: '🏭',
    institutional: '🏛️',
    mixed_use: '🏗️',
  };
  return icons[type] || '🏗️';
}

export const COUNTY_COLORS: Record<string, string> = {
  Central: '#0ea5e9',
  Coast: '#f97316',
  Western: '#22c55e',
  'Rift Valley': '#a855f7',
  Eastern: '#ef4444',
};

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map(row => row.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
