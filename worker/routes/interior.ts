import { Hono } from 'hono';
import { Bindings } from '../db';

export const interiorRoutes = new Hono<{ Bindings: Bindings }>();

const RD: Record<string, any> = {
  living: {
    styles: {
      modern_minimalist: { description: 'Clean lines, neutral colors, functional furniture.', colors: ['#FFFFFF', '#F5F5F5', '#2C3E50', '#E67E22', '#3498DB'], materials: ['Polished concrete', 'Glass partitions', 'Steel accents', 'Linen fabrics'], furniture: [{ name: 'L-shaped Sectional Sofa', description: 'Fabric sectional', price_range: 'KES 45,000 - 85,000', supplier: 'Furniture Palace Kenya' }, { name: 'Walnut Coffee Table', description: 'Minimalist walnut', price_range: 'KES 12,000 - 25,000', supplier: 'Jumia Kenya' }], cost_per_sqm: 8500 },
      swahili_contemporary: { description: 'East African coastal with modern comfort.', colors: ['#F4E1C1', '#1B4F72', '#C0392B', '#27AE60', '#8B4513'], materials: ['Carved wood', 'Kanga fabric', 'Woven baskets', 'Brass fixtures'], furniture: [{ name: 'Carved Dhow Sofa', description: 'Mahogany frame', price_range: 'KES 65,000 - 120,000', supplier: 'Kanu Gear Artisans' }, { name: 'Zanzibar Chest Table', description: 'Hand-painted', price_range: 'KES 18,000 - 35,000', supplier: 'Old Town Artisans Mombasa' }], cost_per_sqm: 12000 },
      afro_modern: { description: 'Bold African patterns, warm earth tones.', colors: ['#D4A574', '#1A1A2E', '#E94560', '#F5B700', '#0F3460'], materials: ['Kitenge upholstery', 'Reclaimed hardwood', 'Woven mats', 'Terracotta'], furniture: [{ name: 'Kitenge Sofa', description: '3-seater', price_range: 'KES 35,000 - 65,000', supplier: 'Kazuri Furniture' }], cost_per_sqm: 10000 },
    },
  },
  bedroom: {
    styles: {
      tropical_retreat: { description: 'Cool, airy Kenya coast spaces.', colors: ['#FFFFFF', '#87CEEB', '#F0E68C', '#228B22', '#DEB887'], materials: ['Cotton linen', 'Bamboo', 'Rattan', 'Tropical prints'], furniture: [{ name: 'Bamboo Bed', description: 'Queen-size', price_range: 'KES 35,000 - 55,000', supplier: 'Kenya Furniture Expo' }], cost_per_sqm: 9000 },
      modern_luxury: { description: 'Sleek, sophisticated premium.', colors: ['#2C3E50', '#ECF0F1', '#C0392B', '#F39C12', '#7F8C8D'], materials: ['Engineered wood', 'Velvet', 'Chrome', 'Mirrors'], furniture: [{ name: 'Platform Bed', description: 'King with storage', price_range: 'KES 55,000 - 95,000', supplier: 'Furniture Palace' }], cost_per_sqm: 14000 },
    },
  },
  kitchen: {
    styles: {
      modern_galley: { description: 'Efficient galley with clean lines.', colors: ['#FFFFFF', '#34495E', '#E74C3C', '#2ECC71', '#F39C12'], materials: ['Quartz', 'Soft-close cabinets', 'Stainless steel', 'Subway tiles'], furniture: [{ name: 'Modular Cabinet Set', description: 'L-shaped', price_range: 'KES 180,000 - 350,000', supplier: 'Kitchen Warehouse Kenya' }, { name: '4-Burner Cooker', description: 'Gas with oven', price_range: 'KES 25,000 - 55,000', supplier: 'Megascope' }], cost_per_sqm: 18000 },
    },
  },
  bathroom: {
    styles: {
      spa_inspired: { description: 'Calming natural sanctuary.', colors: ['#FFFFFF', '#BDC3C7', '#1ABC9C', '#E8D5B7', '#34495E'], materials: ['Natural stone', 'Teak', 'Rain glass', 'Bamboo'], furniture: [{ name: 'Rainfall Shower', description: 'Dual-head', price_range: 'KES 15,000 - 35,000', supplier: 'Tile Centre Kenya' }, { name: 'LED Mirror', description: 'Anti-fog', price_range: 'KES 12,000 - 25,000', supplier: 'Megascope' }], cost_per_sqm: 22000 },
    },
  },
};

interiorRoutes.post('/suggest', async (c) => {
  const { room_type, style, budget_level, area_sqm } = await c.req.json();
  if (!room_type) return c.json({ error: 'room_type required' }, 400);
  const rd = RD[room_type];
  if (!rd) return c.json({ error: `Unknown: ${Object.keys(RD).join(', ')}` }, 400);
  const s = style && rd.styles[style] ? style : Object.keys(rd.styles)[0];
  const sd = rd.styles[s];
  const area = area_sqm || 20;
  const mult = budget_level === 'high' ? 1.5 : budget_level === 'low' ? 0.7 : 1;
  return c.json({
    room_type, selected_style: s, ...sd,
    estimated_cost_kes: Math.round(sd.cost_per_sqm * area * mult),
    available_styles: Object.keys(rd.styles),
    tips: ['Kenya tropical climate favors natural ventilation', 'Mahogany from Nyeri for furniture', 'Maasai beadwork adds authentic touch', 'Light colors maximize natural light', 'Local fixtures avoid 40% import markup'],
  });
});

interiorRoutes.get('/styles/:room_type', async (c) => {
  const rd = RD[c.req.param('room_type')];
  if (!rd) return c.json({ error: 'Not found' }, 404);
  return c.json({
    room_type: c.req.param('room_type'),
    styles: Object.keys(rd.styles).map(k => ({ id: k, name: k.replace(/_/g, ' '), description: rd.styles[k].description })),
  });
});
