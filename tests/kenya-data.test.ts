import { describe, it, expect } from 'vitest';

const KENYA_MATERIALS = [
  { name:'Portland Cement 50kg', category:'cement', unit:'bag', unit_price_kes:750, supplier:'East African Portland Cement', location:'Athi River' },
  { name:'Bamburi Cement 50kg', category:'cement', unit:'bag', unit_price_kes:780, supplier:'Bamburi Cement', location:'Mombasa' },
  { name:'Steel Rebar Y12', category:'steel', unit:'length', unit_price_kes:950, supplier:'Devki Steel', location:'Nairobi' },
  { name:'Machine Cut Stones', category:'blocks', unit:'piece', unit_price_kes:35, supplier:'Machakos Stone Quarry', location:'Machakos' },
  { name:'Cypress Timber 2x3', category:'timber', unit:'piece', unit_price_kes:650, supplier:'Kenya Forestry', location:'Nyeri' },
  { name:'Colorbond Roofing Sheet', category:'roofing', unit:'sheet', unit_price_kes:850, supplier:'Mabati Rolling Mills', location:'Athi River' },
  { name:'Solar Panel 300W', category:'energy', unit:'piece', unit_price_kes:18000, supplier:'M-KOPA Solar', location:'Nairobi' },
];

const SEED_PROJECTS = [
  { name:'Runda Modern Villa', county:'Nairobi', project_type:'residential', estimated_cost_kes:14200000 },
  { name:'Mombasa Beach House', county:'Mombasa', project_type:'residential', estimated_cost_kes:11500000 },
  { name:'Westlands Office Tower', county:'Nairobi', project_type:'commercial', estimated_cost_kes:165000000 },
  { name:'Eldoret Warehouse', county:'Uasin Gishu', project_type:'industrial', estimated_cost_kes:78000000 },
];

describe('Kenya Materials Data', () => {
  it('has materials defined', () => {
    expect(KENYA_MATERIALS.length).toBeGreaterThan(0);
  });
  it('all materials have required fields', () => {
    KENYA_MATERIALS.forEach(m => {
      expect(m.name).toBeTruthy();
      expect(m.category).toBeTruthy();
      expect(m.unit_price_kes).toBeGreaterThan(0);
      expect(m.supplier).toBeTruthy();
    });
  });
  it('has valid KES prices', () => {
    KENYA_MATERIALS.forEach(m => {
      expect(m.unit_price_kes).toBeGreaterThan(10);
      expect(m.unit_price_kes).toBeLessThan(500000);
    });
  });
  it('has Kenyan suppliers', () => {
    const kw = ['Kenya','Nairobi','Mombasa','Local','East Africa','Athi River','Nyeri','Devki','Bamburi','Mabati'];
    KENYA_MATERIALS.forEach(m => {
      expect(kw.some(k => m.supplier.includes(k) || m.location.includes(k))).toBe(true);
    });
  });
});

describe('Seed Projects', () => {
  it('has projects defined', () => {
    expect(SEED_PROJECTS.length).toBeGreaterThan(0);
  });
  it('has positive cost estimates', () => {
    SEED_PROJECTS.forEach(p => {
      expect(p.estimated_cost_kes).toBeGreaterThan(0);
    });
  });
});
