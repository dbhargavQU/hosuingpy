export interface Row {
  score: number;
  title: string;
  acres: number;
  price_usd: number | null;
  price_per_acre: number | null;
  zoning: string | null;
  city: string | null;
  state: string | null;
}

export interface HealthResponse {
  ok: boolean;
  rows: number;
}

export interface SearchRequest {
  q: string;
  limit: number;
  offset: number;
}

export interface SearchResponse {
  count: number;
  rows: Row[];
}

export interface ChatRequest {
  message: string;
  limit: number;
}

export interface ChatResponse {
  filter?: string;
  count?: number;
  rows?: Row[];
  error?: string;
}

export interface GeoRequest {
  q: string;
  limit: number;
  offset: number;
}

export interface GeoJSONFeature {
  type: 'Feature';
  geometry: {
    type: string;
    coordinates: number[][][] | number[][];
  };
  properties: Record<string, unknown>;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}

export type SearchMode = 'dsl' | 'nl';

export interface SearchState {
  mode: SearchMode;
  query: string;
  limit: number;
  offset: number;
  derivedFilter?: string;
}

export interface SearchResult {
  count: number;
  rows: Row[];
  loading: boolean;
  error?: string;
}
