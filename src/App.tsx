import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import FloorPlans from './pages/FloorPlans';
import CostEstimator from './pages/CostEstimator';
import Structural from './pages/Structural';
import InteriorDesign from './pages/InteriorDesign';
import Materials from './pages/Materials';
import EnergyEfficiency from './pages/EnergyEfficiency';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/floor-plans" element={<FloorPlans />} />
          <Route path="/cost-estimator" element={<CostEstimator />} />
          <Route path="/structural" element={<Structural />} />
          <Route path="/interior-design" element={<InteriorDesign />} />
          <Route path="/materials" element={<Materials />} />
          <Route path="/energy" element={<EnergyEfficiency />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
