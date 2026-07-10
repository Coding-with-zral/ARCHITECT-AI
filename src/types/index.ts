export interface Project {
  id: string;
  name: string;
  description: string;
  project_type: ProjectType;
  status: ProjectStatus;
  location: string;
  county: string;
  total_area_sqm: number;
  num_floors: number;
  num_bedrooms: number;
  num_bathrooms: number;
  budget_kes: number;
  estimated_cost_kes: number;
  energy_rating: string;
  created_at: string;
  updated_at: string;
}

export type ProjectType = 'residential' | 'commercial' | 'industrial' | 'institutional' | 'mixed_use';
export type ProjectStatus = 'draft' | 'in_progress' | 'review' | 'approved' | 'construction' | 'completed';

export interface FloorPlan {
  id: string;
  project_id: string;
  floor_number: number;
  name: string;
  rooms: Room[];
  total_area_sqm: number;
  created_at: string;
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  width_m: number;
  length_m: number;
  area_sqm: number;
  x: number;
  y: number;
  color: string;
}

export type RoomType = 'bedroom' | 'bathroom' | 'kitchen' | 'living' | 'dining' | 'office' | 'storage' | 'hallway' | 'master_bedroom' | 'balcony' | 'laundry' | 'study' | 'guest_room' | 'garage';

export interface CostEstimate {
  id: string;
  project_id: string;
  category: CostCategory;
  item: string;
  quantity: number;
  unit: string;
  unit_cost_kes: number;
  total_cost_kes: number;
  supplier?: string;
  notes?: string;
}

export type CostCategory = 'foundation' | 'walls' | 'roofing' | 'flooring' | 'plumbing' | 'electrical' | 'finishing' | 'labor' | 'permits' | 'landscaping';

export interface Material {
  id: string;
  name: string;
  category: string;
  unit: string;
  unit_price_kes: number;
  supplier: string;
  location: string;
  in_stock: number;
  eco_friendly: number;
  thermal_rating: number;
  durability_years: number;
  description: string;
}

export interface EnergyAnalysis {
  project_id: string;
  solar_potential: number;
  estimated_monthly_kwh: number;
  solar_savings_kes: number;
  insulation_score: number;
  ventilation_score: number;
  overall_rating: string;
  recommendations: string[];
  annual_cost_kes: number;
  green_features: GreenFeature[];
}

export interface GreenFeature {
  name: string;
  description: string;
  cost_kes: number;
  annual_savings_kes: number;
  payback_years: number;
  applicable: boolean;
}

export interface StructuralSuggestion {
  id: string;
  project_id: string;
  category: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimated_cost_impact_kes: number;
  building_code_reference: string;
}

export interface DashboardStats {
  total_projects: number;
  active_projects: number;
  total_estimated_cost_kes: number;
  average_cost_per_sqm: number;
  energy_efficient_projects: number;
  projects_by_status: Record<string, number>;
  projects_by_type: Record<string, number>;
  monthly_costs: { month: string; cost: number }[];
}
