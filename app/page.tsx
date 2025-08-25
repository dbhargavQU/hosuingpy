'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import SearchPanel from './components/SearchPanel';
import ResultsTable from './components/ResultsTable';
import MapPanel from './components/MapPanel';
import Footer from './components/Footer';
import { postSearch, postChat, postGeo, ApiError } from './lib/api';
import type { SearchState, SearchResult, GeoJSONFeatureCollection } from './lib/types';

const INITIAL_SEARCH_STATE: SearchState = {
  mode: 'dsl',
  query: 'acres=1..5',
  limit: 20,
  offset: 0,
};

const INITIAL_RESULT: SearchResult = {
  count: 0,
  rows: [],
  loading: false,
};

export default function HomePage() {
  const [searchState, setSearchState] = useState<SearchState>(INITIAL_SEARCH_STATE);
  const [result, setResult] = useState<SearchResult>(INITIAL_RESULT);
  const [geoData, setGeoData] = useState<GeoJSONFeatureCollection | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoAvailable, setGeoAvailable] = useState<boolean | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Check if geo endpoint is available on mount
  useEffect(() => {
    const checkGeoAvailability = async () => {
      try {
        const testGeo = await postGeo({ q: '', limit: 1, offset: 0 });
        setGeoAvailable(testGeo !== null);
      } catch (error) {
        setGeoAvailable(false);
      }
    };
    checkGeoAvailability();
  }, []);

  // Perform initial search on mount
  useEffect(() => {
    performSearch(INITIAL_SEARCH_STATE);
  }, []);

  const performSearch = useCallback(async (currentSearchState?: SearchState) => {
    const state = currentSearchState || searchState;
    
    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setResult(prev => ({ ...prev, loading: true, error: undefined }));

    try {
      let searchResponse;
      let derivedFilter: string | undefined;

      if (state.mode === 'nl' && state.query.trim()) {
        // Natural language search
        const chatResponse = await postChat({
          message: state.query,
          limit: state.limit,
        });

        if (chatResponse.error) {
          throw new Error(chatResponse.error);
        }

        if (chatResponse.filter && chatResponse.rows) {
          // Chat returned both filter and rows
          derivedFilter = chatResponse.filter;
          searchResponse = {
            count: chatResponse.count || 0,
            rows: chatResponse.rows,
          };
        } else if (chatResponse.filter) {
          // Chat returned only filter, need to search with it
          derivedFilter = chatResponse.filter;
          searchResponse = await postSearch({
            q: chatResponse.filter,
            limit: state.limit,
            offset: state.offset,
          });
        } else {
          throw new Error('Invalid response from chat endpoint');
        }

        // Update search state with derived filter
        setSearchState(prev => ({ ...prev, derivedFilter }));
      } else {
        // DSL search
        searchResponse = await postSearch({
          q: state.query,
          limit: state.limit,
          offset: state.offset,
        });
      }

      if (controller.signal.aborted) return;

      setResult({
        count: searchResponse.count,
        rows: searchResponse.rows,
        loading: false,
      });

      // Fetch geo data if available
      if (geoAvailable && state.query.trim()) {
        setGeoLoading(true);
        try {
          const geoResponse = await postGeo({
            q: state.query,
            limit: state.limit,
            offset: state.offset,
          });
          if (!controller.signal.aborted) {
            setGeoData(geoResponse);
          }
        } catch (error) {
          console.warn('Geo data fetch failed:', error);
        } finally {
          if (!controller.signal.aborted) {
            setGeoLoading(false);
          }
        }
      }
    } catch (error) {
      if (controller.signal.aborted) return;

      const errorMessage = error instanceof ApiError 
        ? error.message 
        : error instanceof Error 
          ? error.message 
          : 'An unknown error occurred';

      setResult(prev => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
    } finally {
      if (controller.signal.aborted) return;
      abortControllerRef.current = null;
    }
  }, [geoAvailable]);

  const handleSearchStateChange = useCallback((newState: SearchState) => {
    setSearchState(newState);
  }, []);

  const handleSearch = useCallback(() => {
    // Reset offset when performing a new search
    const newState = { ...searchState, offset: 0 };
    setSearchState(newState);
    performSearch(newState);
  }, [searchState, performSearch]);

  const handlePageChange = useCallback((newOffset: number) => {
    setSearchState(prev => ({ ...prev, offset: newOffset }));
  }, []);

  // Re-run search when offset changes (pagination)
  useEffect(() => {
    if (searchState.offset !== 0) {
      performSearch(searchState);
    }
  }, [searchState.offset, performSearch]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />
      
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Search Panel */}
          <SearchPanel
            searchState={searchState}
            onSearchStateChange={handleSearchStateChange}
            onSearch={handleSearch}
            loading={result.loading}
          />

          {/* Results and Map */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Results Table */}
            <div className="xl:col-span-2">
              <ResultsTable
                result={result}
                limit={searchState.limit}
                offset={searchState.offset}
                onPageChange={handlePageChange}
              />
            </div>

            {/* Map Panel */}
            <div className="xl:col-span-1">
              {geoAvailable === null ? (
                <div className="bg-white shadow-sm border border-gray-200 rounded-lg p-6">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-2"></div>
                    <p className="text-sm text-gray-600">Checking map availability...</p>
                  </div>
                </div>
              ) : geoAvailable ? (
                <MapPanel
                  geoData={geoData}
                  loading={geoLoading}
                />
              ) : (
                <div className="bg-white shadow-sm border border-gray-200 rounded-lg p-6">
                  <div className="text-center">
                    <div className="text-gray-400 text-2xl mb-2">🗺️</div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Map Not Available</h3>
                    <p className="text-gray-600 mb-4">
                      The geographic data endpoint is not available on your backend.
                    </p>
                    <p className="text-sm text-gray-500">
                      To enable maps, add a POST /geo endpoint to your FastAPI backend that returns GeoJSON FeatureCollection.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
