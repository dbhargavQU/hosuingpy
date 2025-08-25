import type {
  HealthResponse,
  SearchRequest,
  SearchResponse,
  ChatRequest,
  ChatResponse,
  GeoRequest,
  GeoJSONFeatureCollection,
} from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://127.0.0.1:8000';

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public response?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  
  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorBody = await response.text();
        errorMessage += `: ${errorBody}`;
      } catch {
        // Ignore error body parsing failures
      }
      throw new ApiError(errorMessage, response.status);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new ApiError('Network error - unable to connect to server', 0);
    }
    throw new ApiError(`Request failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 0);
  }
}

export async function getHealth(): Promise<HealthResponse> {
  return fetchApi<HealthResponse>('/');
}

export async function postSearch(request: SearchRequest): Promise<SearchResponse> {
  return fetchApi<SearchResponse>('/search', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function postChat(request: ChatRequest): Promise<ChatResponse> {
  return fetchApi<ChatResponse>('/chat', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function postGeo(request: GeoRequest): Promise<GeoJSONFeatureCollection | null> {
  try {
    return await fetchApi<GeoJSONFeatureCollection>('/geo', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      // Geo endpoint not available
      return null;
    }
    throw error;
  }
}

export { ApiError };
