import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import Sidebar, { NAV_ITEMS } from './Sidebar';

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const currentNav = NAV_ITEMS.find(item => item.path === location.pathname);
  const pageTitle = currentNav ? currentNav.label : 'Workspace';

  return (
    <div className="min-h-screen bg-surface-50">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(prev => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={`min-h-screen transition-all duration-200 ${collapsed ? 'lg:ml-16' : 'lg:ml-64'}`}>
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-surface-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-surface-600 hover:text-surface-900 rounded-lg hover:bg-surface-100"
              aria-label="Open navigation"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="flex items-center gap-2 text-sm text-surface-500 min-w-0">
              <Link to="/" className="hover:text-surface-900 transition-colors whitespace-nowrap shrink-0">
                ArchitectAI
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-surface-900 truncate">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button type="button" onClick={() => { if (window.confirm('Reset all demo changes in this tab?')) window.location.reload(); }} className="btn-secondary text-xs">Reset demo</button>
            <Link to="/projects?new=1" className="btn-primary text-xs sm:text-sm py-2 px-4 whitespace-nowrap shrink-0">
              New Project
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto">
          <aside role="note" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>Public sample-data demo.</strong> All projects are fictional. Edits stay in this browser tab and reset when you refresh. Do not enter personal or client information. Cost, energy, and structural calculations are illustrative only, not professional design or construction advice. No live AI, payments, or hosted database.
          </aside>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
