import { useState, type FormEvent } from 'react';
import { unlockWorkspace, lockWorkspace } from './utils/api';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import { ToastProvider } from './components/Toast';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import FloorPlans from './pages/FloorPlans';
import CostEstimator from './pages/CostEstimator';
import Structural from './pages/Structural';
import InteriorDesign from './pages/InteriorDesign';
import Materials from './pages/Materials';
import EnergyEfficiency from './pages/EnergyEfficiency';
import Counties from './pages/Counties';

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError('');
    try { await unlockWorkspace(token); setAuthenticated(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to unlock workspace'); }
    finally { setToken(''); setLoading(false); }
  };
  if (!authenticated) return (
    <main className="min-h-screen bg-surface-50 flex items-center justify-center p-6">
      <form onSubmit={login} className="w-full max-w-md bg-white border border-surface-200 p-8 rounded-xl space-y-4">
        <h1 className="text-2xl font-bold">ArchitectAI Kenya</h1>
        <p className="text-surface-600">Private owner workspace. Enter your authorized access token to continue.</p>
        <label className="block text-sm font-semibold" htmlFor="owner-token">Access token</label>
        <input id="owner-token" type="password" autoComplete="off" required minLength={32} maxLength={256} value={token} onChange={e => setToken(e.target.value)} className="w-full border rounded-lg p-3" />
        {error && <p role="alert" className="text-red-600">{error}</p>}
        <button className="btn-primary w-full" type="submit" disabled={loading}>{loading ? 'Checking…' : 'Unlock workspace'}</button>
      </form>
    </main>
  );
  const logout = () => { lockWorkspace(); setAuthenticated(false); };
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout onLogout={logout} />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/floor-plans" element={<FloorPlans />} />
            <Route path="/cost-estimator" element={<CostEstimator />} />
            <Route path="/structural" element={<Structural />} />
            <Route path="/interior-design" element={<InteriorDesign />} />
            <Route path="/materials" element={<Materials />} />
            <Route path="/energy" element={<EnergyEfficiency />} />
            <Route path="/counties" element={<Counties />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
