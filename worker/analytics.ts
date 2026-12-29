export interface CountyProfile {
  name: string;
  region: string;
  avg_cost_sqm: number;
  soil: string;
  climate: string;
  population: string;
  seismic_zone: '2A' | '2B';
  wind_speed: number;
  rainfall_mm: number;
  sun_hours: number;
}

export const COUNTY_PROFILES: Record<string, CountyProfile> = {
  Nairobi: { name: 'Nairobi', region: 'Central', avg_cost_sqm: 28000, soil: 'Volcanic clay', climate: 'Sub-humid', population: '4.4M', seismic_zone: '2A', wind_speed: 120, rainfall_mm: 1000, sun_hours: 6.5 },
  Mombasa: { name: 'Mombasa', region: 'Coast', avg_cost_sqm: 25000, soil: 'Coral limestone', climate: 'Tropical', population: '1.2M', seismic_zone: '2A', wind_speed: 160, rainfall_mm: 1100, sun_hours: 7.5 },
  Kisumu: { name: 'Kisumu', region: 'Western', avg_cost_sqm: 20000, soil: 'Black cotton', climate: 'Lake basin', population: '1.1M', seismic_zone: '2A', wind_speed: 130, rainfall_mm: 1250, sun_hours: 6.8 },
  Nakuru: { name: 'Nakuru', region: 'Rift Valley', avg_cost_sqm: 22000, soil: 'Volcanic', climate: 'Highland', population: '570K', seismic_zone: '2B', wind_speed: 110, rainfall_mm: 950, sun_hours: 6.3 },
  Kiambu: { name: 'Kiambu', region: 'Central', avg_cost_sqm: 26000, soil: 'Red volcanic', climate: 'Sub-humid', population: '2.4M', seismic_zone: '2A', wind_speed: 115, rainfall_mm: 1100, sun_hours: 6.4 },
  'Uasin Gishu': { name: 'Uasin Gishu', region: 'Rift Valley', avg_cost_sqm: 19000, soil: 'Clay loam', climate: 'Highland', population: '1.2M', seismic_zone: '2A', wind_speed: 125, rainfall_mm: 1100, sun_hours: 6.5 },
  Kilifi: { name: 'Kilifi', region: 'Coast', avg_cost_sqm: 18000, soil: 'Sandy coastal', climate: 'Tropical', population: '1.5M', seismic_zone: '2A', wind_speed: 155, rainfall_mm: 1050, sun_hours: 7.8 },
  Machakos: { name: 'Machakos', region: 'Eastern', avg_cost_sqm: 21000, soil: 'Black cotton', climate: 'Semi-arid', population: '1.4M', seismic_zone: '2A', wind_speed: 115, rainfall_mm: 750, sun_hours: 6.8 },
  Meru: { name: 'Meru', region: 'Eastern', avg_cost_sqm: 20000, soil: 'Volcanic loam', climate: 'Highland', population: '1.5M', seismic_zone: '2A', wind_speed: 110, rainfall_mm: 1300, sun_hours: 6.2 },
  Nyeri: { name: 'Nyeri', region: 'Central', avg_cost_sqm: 23000, soil: 'Red volcanic', climate: 'Highland', population: '760K', seismic_zone: '2A', wind_speed: 110, rainfall_mm: 1200, sun_hours: 6.1 },
  Narok: { name: 'Narok', region: 'Rift Valley', avg_cost_sqm: 17000, soil: 'Sandy loam', climate: 'Semi-arid', population: '990K', seismic_zone: '2B', wind_speed: 120, rainfall_mm: 700, sun_hours: 6.9 },
  Embu: { name: 'Embu', region: 'Eastern', avg_cost_sqm: 19000, soil: 'Volcanic', climate: 'Highland', population: '600K', seismic_zone: '2A', wind_speed: 110, rainfall_mm: 1250, sun_hours: 6.4 },
  Kakamega: { name: 'Kakamega', region: 'Western', avg_cost_sqm: 17500, soil: 'Clay', climate: 'Sub-humid', population: '1.9M', seismic_zone: '2A', wind_speed: 125, rainfall_mm: 1900, sun_hours: 6.3 },
  Bungoma: { name: 'Bungoma', region: 'Western', avg_cost_sqm: 16000, soil: 'Black cotton', climate: 'Sub-humid', population: '1.7M', seismic_zone: '2A', wind_speed: 125, rainfall_mm: 1500, sun_hours: 6.4 },
  Laikipia: { name: 'Laikipia', region: 'Central', avg_cost_sqm: 18000, soil: 'Mixed', climate: 'Semi-arid', population: '518K', seismic_zone: '2A', wind_speed: 115, rainfall_mm: 650, sun_hours: 7.1 },
};

export function getCountyProfile(county: string): CountyProfile {
  return COUNTY_PROFILES[county] || COUNTY_PROFILES.Nairobi;
}

const BASELINE_RATE = 22000;
const TYPE_MULT: Record<string, number> = {
  residential: 1.0,
  mixed_use: 1.18,
  commercial: 1.35,
  institutional: 1.28,
  industrial: 0.85,
};

export function computeCostItems(
  projectType: string,
  county: string,
  area: number,
  floors: number,
  baths: number
): [string, string, number, string, number, number, string, string][] {
  const safeArea = Math.max(area, 20);
  const safeFloors = Math.max(floors, 1);
  const safeBaths = Math.max(baths, 1);
  const profile = getCountyProfile(county);

  const regionalFactor = profile.avg_cost_sqm / BASELINE_RATE;
  const typeFactor = TYPE_MULT[projectType] || 1.0;
  const floorFactor = 1 + Math.min(safeFloors - 1, 10) * 0.04;
  const isBlackCotton = profile.soil.toLowerCase().includes('black cotton');
  const isCoastal = profile.name === 'Mombasa' || profile.name === 'Kilifi';
  const foundationMult = isBlackCotton ? 1.35 : isCoastal ? 1.22 : 1.0;
  const roofMult = isCoastal ? 1.18 : 1.0;

  const roundPrice = (v: number) => Math.max(100, Math.round(v / 50) * 50);

  const fQty = Math.round(safeArea * 0.3 * 10) / 10;
  const fUnit = roundPrice(8500 * regionalFactor * foundationMult);
  const wQty = Math.round(safeArea * 1.8 * 10) / 10;
  const wUnit = roundPrice(1800 * regionalFactor);
  const rQty = Math.round((safeArea / safeFloors) * 1.15 * 10) / 10;
  const rUnit = roundPrice(3500 * regionalFactor * roofMult);
  const flQty = safeArea;
  const flUnit = roundPrice(2500 * regionalFactor * typeFactor);
  const pQty = safeBaths + 1;
  const pUnit = roundPrice(85000 * regionalFactor);
  const eQty = Math.max(4, Math.round(safeArea * 0.5));
  const eUnit = roundPrice(3500 * regionalFactor);
  const ptQty = Math.round(safeArea * 3);
  const ptUnit = roundPrice(450 * regionalFactor);
  const lQty = safeArea;
  const lUnit = roundPrice(10000 * regionalFactor * typeFactor * floorFactor);
  const permUnit = roundPrice(150000 * regionalFactor * typeFactor * Math.sqrt(safeFloors));
  const landQty = Math.round((safeArea / safeFloors) * 0.35 * 10) / 10;
  const landUnit = roundPrice(1200 * regionalFactor);

  return [
    ['foundation', isBlackCotton ? 'Raft / Deep Foundation' : isCoastal ? 'Sulfate-Resistant Footings' : 'Strip Foundation & Footings', fQty, 'm3', fUnit, Math.round(fQty * fUnit), 'Mars Concrete', `${profile.soil} soil allowance (${profile.name})`],
    ['walls', 'Machine-Cut Block Walling', wQty, 'm2', wUnit, Math.round(wQty * wUnit), 'Machakos Stone Quarry', `Adjusted for ${profile.name} haulage`],
    ['roofing', isCoastal ? 'Corrosion-Resistant Roofing' : 'Colorbond Roofing System', rQty, 'm2', rUnit, Math.round(rQty * rUnit), 'Mabati Rolling Mills', `${profile.wind_speed} km/h wind rating`],
    ['flooring', 'Floor Finishes & Tiles', flQty, 'm2', flUnit, Math.round(flQty * flUnit), 'Tile Centre Kenya', `${projectType.replace(/_/g, ' ')} finish grade`],
    ['plumbing', 'Plumbing & Drainage', pQty, 'points', pUnit, Math.round(pQty * pUnit), 'Kevian Kenya', `${safeBaths} wet areas + main riser`],
    ['electrical', 'Electrical & Distribution', eQty, 'points', eUnit, Math.round(eQty * eUnit), 'Schneider Electric', 'Wiring, DB & surge protection'],
    ['finishing', 'Interior & Exterior Painting', ptQty, 'm2', ptUnit, Math.round(ptQty * ptUnit), 'Kansai Paints', 'Primer + 2 weatherproof coats'],
    ['labor', 'Construction Labor', lQty, 'm2', lUnit, Math.round(lQty * lUnit), 'Registered Contractor', `${safeFloors}-floor build complexity`],
    ['permits', 'County Approvals & Permits', 1, 'lot', permUnit, permUnit, `${profile.name} County`, 'NCA, NEMA & plan approval'],
    ['landscaping', 'Site Works & Drainage', landQty, 'm2', landUnit, Math.round(landQty * landUnit), 'Local Contractor', `Rainfall: ${profile.rainfall_mm} mm/yr`],
  ];
}

export function computeStructuralSuggestions(
  county: string,
  floors: number,
  area: number
): [string, string, string, string, number, string][] {
  const profile = getCountyProfile(county);
  const safeFloors = Math.max(floors, 1);
  const safeArea = Math.max(area, 20);
  const isCoastal = profile.name === 'Mombasa' || profile.name === 'Kilifi';
  const isBlackCotton = profile.soil.toLowerCase().includes('black cotton');
  const isSeismic2B = profile.seismic_zone === '2B';
  const highRain = profile.rainfall_mm >= 1250;

  return [
    [
      'Foundation',
      isBlackCotton ? 'Black Cotton Soil Mitigation' : isCoastal ? 'Coastal Sulfate Protection' : 'Standard Strip Foundation',
      isBlackCotton
        ? `${profile.name} has expansive black cotton soil. Use a raft foundation or excavate 1.5m+ to firm strata with gravel blinding.`
        : isCoastal
          ? `${profile.name} has ${profile.soil.toLowerCase()}. Specify sulfate-resistant cement and epoxy-coated rebar.`
          : `${profile.name} (${profile.soil}) supports standard strip foundations following a bearing capacity test.`,
      isBlackCotton || safeFloors >= 3 ? 'high' : 'medium',
      Math.round(safeArea * (isBlackCotton ? 2800 : isCoastal ? 2400 : 1800)),
      'KS 1209:2020',
    ],
    [
      'Structural Frame',
      safeFloors >= 3 ? 'Reinforced Concrete Frame' : 'Load-Bearing Masonry & Ring Beam',
      safeFloors >= 3
        ? `${safeFloors}-story build requires RC column-beam frame with shear walls (min C30 concrete).`
        : 'Load-bearing machine-cut masonry with continuous RC ring beam at lintel and slab levels.',
      safeFloors >= 3 ? 'critical' : 'medium',
      safeFloors >= 3 ? Math.round(safeArea * 4500) : Math.round(safeArea * 1800),
      'KS 1207:2020',
    ],
    [
      'Seismic',
      `Seismic Zone ${profile.seismic_zone} Detailing`,
      isSeismic2B
        ? `Rift Valley Zone 2B (${profile.name}) requires enhanced ductile ties, closer stirrup spacing, and tied foundations.`
        : `Zone 2A (${profile.name}) requires standard ductile reinforcement and confined masonry columns.`,
      isSeismic2B ? 'high' : 'medium',
      Math.round(safeArea * (isSeismic2B ? 1800 : 1100)),
      'KS 1208:2020',
    ],
    [
      'Drainage',
      highRain ? 'Heavy-Rainfall Stormwater Control' : 'Perimeter Drainage & Waterproofing',
      `Annual rainfall in ${profile.name} averages ${profile.rainfall_mm} mm. ${highRain ? 'Size French drains, roof gutters, and soak pits for peak storm discharge.' : 'Include perimeter apron drains and damp-proof course (DPC).'}`,
      highRain ? 'high' : 'medium',
      Math.round(safeArea * (highRain ? 1200 : 750)),
      'KS 1212:2020',
    ],
    [
      'Wind',
      `Wind Bracing (${profile.wind_speed} km/h)`,
      isCoastal
        ? `Coastal gust rating ${profile.wind_speed} km/h requires hurricane straps, purlin anchors, and shorter roof overhangs.`
        : `Inland design speed ${profile.wind_speed} km/h satisfied by standard hoop-iron truss tie-downs.`,
      isCoastal ? 'high' : 'low',
      Math.round(safeArea * (isCoastal ? 1400 : 500)),
      'KS 1206:2020',
    ],
  ];
}

export function computeEnergyRating(
  totalAreaSqm: number,
  numFloors: number,
  numBedrooms: number,
  county: string,
  projectType: string
): { score: number; rating: string; paybackYears: number; annualSavingsKes: number; greenInvestmentKes: number; sunHours: number } {
  const safeArea = Math.max(totalAreaSqm, 20);
  const safeFloors = Math.max(numFloors, 1);
  const safeBeds = Math.max(numBedrooms, 1);
  const profile = getCountyProfile(county);
  const sun = profile.sun_hours;

  const roofArea = Math.max((safeArea * 0.7) / safeFloors, 1);
  const panels = Math.max(Math.floor(roofArea / 2) * 300, 300);
  const monthlyGen = (panels * sun * 0.8 * 30) / 1000;
  const monthlyUse = Math.max(safeArea * (projectType === 'commercial' ? 25 : 12), 1);
  const baseCost = projectType === 'commercial' ? 22 : 18;
  const annualCost = monthlyUse * baseCost * 12;
  const monthlySolarSavings = Math.min(monthlyGen, monthlyUse) * 22;
  const annualSolarSavings = monthlySolarSavings * 12;

  const solarCost = panels * 60;
  const swhCost = 65000;
  const swhSavings = safeBeds * 1200 * 12;
  const insCost = Math.round(roofArea * 850);
  const insSavings = Math.round(roofArea * 150);
  const ventCost = Math.round(safeArea * 200);
  const ventSavings = Math.round(annualCost * 0.15);
  const rainCost = 45000;
  const rainSavings = 18000;
  const ledCost = Math.round(safeArea * 150);
  const ledSavings = Math.round(safeArea * 80);

  const greenInvestmentKes = solarCost + swhCost + insCost + ventCost + rainCost + ledCost;
  const annualSavingsKes = Math.round(annualSolarSavings + swhSavings + insSavings + ventSavings + rainSavings + ledSavings);
  const score = Math.min(100, Math.round((annualSolarSavings / annualCost) * 40 + (annualSavingsKes / annualCost) * 30 + (sun / 8) * 30));

  let rating = 'D';
  if (score >= 80) rating = 'A+';
  else if (score >= 65) rating = 'A';
  else if (score >= 50) rating = 'B';
  else if (score >= 35) rating = 'C';

  return {
    score,
    rating,
    paybackYears: annualSavingsKes > 0 ? Math.round((greenInvestmentKes / annualSavingsKes) * 10) / 10 : 99,
    annualSavingsKes,
    greenInvestmentKes,
    sunHours: sun,
  };
}

interface GeneratedRoom {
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

const ROOM_COLORS: Record<string, string> = {
  bedroom: '#E0E7FF',
  bathroom: '#CFFAFE',
  kitchen: '#FFEDD5',
  living: '#DCFCE7',
  dining: '#FEE2E2',
  office: '#EDE9FE',
  storage: '#E2E8F0',
  master_bedroom: '#C7D2FE',
  balcony: '#D1FAE5',
  study: '#FEF3C7',
};

export function generateFloorRooms(
  projectType: string,
  floorNumber: number,
  totalFloors: number,
  floorAreaSqm: number,
  numBedrooms: number,
  numBathrooms: number,
  seedPrefix: string
): GeneratedRoom[] {
  const isRes = projectType === 'residential' || projectType === 'mixed_use';
  const scaleFactor = Math.min(1.45, Math.max(0.75, Math.sqrt(Math.max(floorAreaSqm, 40) / 140)));
  const roundHalf = (n: number) => Math.max(2, Math.round(n * 2) / 2);

  let specs: { name: string; type: string; w: number; l: number }[] = [];

  if (isRes) {
    if (floorNumber === 1) {
      const groundBeds = totalFloors > 1 ? 1 : Math.min(Math.max(numBedrooms, 1), 4);
      const groundBaths = totalFloors > 1 ? 1 : Math.min(Math.max(numBathrooms, 1), 3);
      specs = [
        { name: 'Living Room', type: 'living', w: roundHalf(5.5 * scaleFactor), l: roundHalf(4.5 * scaleFactor) },
        { name: 'Dining Area', type: 'dining', w: roundHalf(4 * scaleFactor), l: roundHalf(4 * scaleFactor) },
        { name: 'Kitchen', type: 'kitchen', w: roundHalf(3.5 * scaleFactor), l: roundHalf(3.5 * scaleFactor) },
        ...Array.from({ length: groundBeds }, (_, i) => ({
          name: i === 0 && totalFloors === 1 ? 'Master Bedroom' : i === 0 ? 'Guest Bedroom' : `Bedroom ${i + 1}`,
          type: i === 0 && totalFloors === 1 ? 'master_bedroom' : 'bedroom',
          w: roundHalf((i === 0 ? 4.5 : 3.5) * scaleFactor),
          l: roundHalf(3.5 * scaleFactor),
        })),
        ...Array.from({ length: groundBaths }, (_, i) => ({
          name: `Bathroom ${i + 1}`,
          type: 'bathroom',
          w: roundHalf(2.5),
          l: roundHalf(2.5),
        })),
      ];
    } else {
      const remainingBeds = Math.max(1, Math.ceil(Math.max(numBedrooms - 1, 1) / Math.max(totalFloors - 1, 1)));
      const upperBaths = Math.max(1, Math.ceil(Math.max(numBathrooms - 1, 1) / Math.max(totalFloors - 1, 1)));
      specs = [
        ...Array.from({ length: Math.min(remainingBeds, 4) }, (_, i) => ({
          name: floorNumber === 2 && i === 0 ? 'Master Suite' : `Bedroom ${i + 2}`,
          type: floorNumber === 2 && i === 0 ? 'master_bedroom' : 'bedroom',
          w: roundHalf((i === 0 ? 5 : 3.5) * scaleFactor),
          l: roundHalf(4 * scaleFactor),
        })),
        ...Array.from({ length: Math.min(upperBaths, 3) }, (_, i) => ({
          name: `Bathroom ${i + 1}`,
          type: 'bathroom',
          w: 2.5,
          l: 2.5,
        })),
        { name: 'Family Lounge', type: 'study', w: roundHalf(4 * scaleFactor), l: roundHalf(3.5 * scaleFactor) },
        { name: 'Balcony', type: 'balcony', w: roundHalf(4 * scaleFactor), l: 2 },
      ];
    }
  } else if (projectType === 'industrial') {
    specs = [
      { name: 'Main Storage Bay', type: 'storage', w: 9, l: 6 },
      { name: 'Dispatch Dock', type: 'storage', w: 5, l: 4 },
      { name: 'Operations Office', type: 'office', w: 4, l: 3.5 },
      { name: 'Staff Washrooms', type: 'bathroom', w: 3, l: 2.5 },
    ];
  } else {
    specs = [
      { name: floorNumber === 1 ? 'Reception & Lobby' : `Floor ${floorNumber} Corridor`, type: 'living', w: 5.5, l: 4 },
      { name: 'Open Workspace', type: 'office', w: 6.5, l: 4.5 },
      { name: 'Boardroom', type: 'study', w: 4.5, l: 3.5 },
      { name: 'Executive Office', type: 'office', w: 3.5, l: 3.5 },
      { name: 'Restrooms', type: 'bathroom', w: 3, l: 2.5 },
      { name: 'Pantry', type: 'kitchen', w: 3, l: 2.5 },
    ];
  }

  const SCALE = 28;
  const CANVAS_W = 840;
  let curX = 28;
  let curY = 28;
  let rowMaxH = 0;

  return specs.map((spec, idx) => {
    const pxW = Math.min(spec.w * SCALE, 320);
    const pxH = Math.min(spec.l * SCALE, 200);
    if (curX + pxW > CANVAS_W - 28) {
      curX = 28;
      curY += rowMaxH + 14;
      rowMaxH = 0;
    }
    const room: GeneratedRoom = {
      id: `${seedPrefix}-f${floorNumber}-r${idx + 1}`,
      name: spec.name,
      type: spec.type,
      width_m: spec.w,
      length_m: spec.l,
      area_sqm: Math.round(spec.w * spec.l * 100) / 100,
      x: curX,
      y: Math.min(curY, 440),
      color: ROOM_COLORS[spec.type] || '#E2E8F0',
    };
    curX += pxW + 14;
    rowMaxH = Math.max(rowMaxH, pxH);
    return room;
  });
}
