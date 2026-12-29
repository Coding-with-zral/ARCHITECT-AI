import { Hono } from 'hono';
import { COUNTY_PROFILES } from '../analytics';

export const countiesRoutes = new Hono();

countiesRoutes.get('/', async (c) => {
  return c.json(
    Object.values(COUNTY_PROFILES).map(p => ({
      name: p.name,
      region: p.region,
      avg_cost_sqm: p.avg_cost_sqm,
      soil: p.soil,
      climate: p.climate,
      population: p.population,
      seismic_zone: p.seismic_zone,
      wind_speed: p.wind_speed,
      rainfall_mm: p.rainfall_mm,
      sun_hours: p.sun_hours,
    }))
  );
});
