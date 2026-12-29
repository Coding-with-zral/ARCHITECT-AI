import { describe, it, expect } from 'vitest';
import { MATERIALS_DATA } from '../worker/data/materials';
import { PROJECTS_DATA } from '../worker/data/projects';
import { KENYA_COUNTIES } from '../src/utils/kenya';

const counties = new Set(KENYA_COUNTIES.map(c => c.name));
// County names plus the local industrial town represented in the sample catalog.
const sampleLocations = new Set([...counties, 'Athi River']);

describe('Kenya Materials Data', () => {
  it('has materials defined', () => expect(MATERIALS_DATA.length).toBeGreaterThan(0));
  it('all materials have required fields', () => {
    for (const [name, category, unit, price, supplier, location] of MATERIALS_DATA) {
      expect(name).toBeTruthy(); expect(category).toBeTruthy(); expect(unit).toBeTruthy();
      expect(Number.isFinite(price)).toBe(true); expect(supplier).toBeTruthy(); expect(location).toBeTruthy();
    }
  });
  it('has valid positive sample KES prices', () => {
    for (const [, , , price] of MATERIALS_DATA) {
      expect(price).toBeGreaterThan(0); expect(price).toBeLessThan(500000);
    }
  });
  it('uses supported Kenyan sample locations, not supplier-name guesses', () => {
    for (const [name, , , , , location] of MATERIALS_DATA) expect(sampleLocations.has(location), `${name}: ${location}`).toBe(true);
  });
});

describe('Seed Projects', () => {
  it('has projects defined with supported counties', () => {
    expect(PROJECTS_DATA.length).toBeGreaterThan(0);
    for (const [name, , , , , county] of PROJECTS_DATA) expect(counties.has(county), name).toBe(true);
  });
  it('has positive sample cost estimates', () => {
    for (const project of PROJECTS_DATA) expect(project[11]).toBeGreaterThan(0);
  });
});
