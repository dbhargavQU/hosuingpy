'use client';

import { useState, useCallback } from 'react';
import type { SearchMode, SearchState } from '../lib/types';

interface SearchPanelProps {
  searchState: SearchState;
  onSearchStateChange: (state: SearchState) => void;
  onSearch: () => void;
  loading: boolean;
}

const QUICK_CHIPS = [
  { label: '1-3 acres', query: 'acres=1..3' },
  { label: '2+ acres LDR', query: 'acres>=2 AND zoning=LDR' },
  { label: 'LDR/R1 zoning', query: 'zoning=LDR,R1' },
  { label: '5+ acres', query: 'acres>=5' },
];

const DSL_HELP = [
  'acres=MIN..MAX (range)',
  'acres>=N, acres<N (comparisons)',
  'zoning=CODE1,CODE2 (multiple codes)',
  'AND / OR (combine filters)',
];

export default function SearchPanel({
  searchState,
  onSearchStateChange,
  onSearch,
  loading,
}: SearchPanelProps) {
  const [showHelp, setShowHelp] = useState(false);

  const handleModeChange = useCallback((mode: SearchMode) => {
    onSearchStateChange({
      ...searchState,
      mode,
      derivedFilter: undefined,
    });
  }, [searchState, onSearchStateChange]);

  const handleQueryChange = useCallback((query: string) => {
    onSearchStateChange({
      ...searchState,
      query,
      derivedFilter: undefined,
    });
  }, [searchState, onSearchStateChange]);

  const handleLimitChange = useCallback((limit: number) => {
    onSearchStateChange({
      ...searchState,
      limit,
      offset: 0, // Reset to first page when changing limit
    });
  }, [searchState, onSearchStateChange]);

  const handleQuickChip = useCallback((query: string) => {
    onSearchStateChange({
      ...searchState,
      query,
      offset: 0,
      derivedFilter: undefined,
    });
    onSearch();
  }, [searchState, onSearchStateChange, onSearch]);

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSearch();
    }
  }, [onSearch]);

  const placeholder = searchState.mode === 'dsl' 
    ? 'acres=2..5 AND zoning=LDR'
    : 'find 2 to 5 acres zoned LDR';

  return (
    <div className="bg-white shadow-sm border border-gray-200 rounded-lg p-6">
      <div className="space-y-4">
        {/* Mode Toggle */}
        <div className="flex items-center space-x-4">
          <span className="text-sm font-medium text-gray-700">Search Mode:</span>
          <div className="flex rounded-md shadow-sm">
            <button
              type="button"
              onClick={() => handleModeChange('dsl')}
              className={`px-4 py-2 text-sm font-medium rounded-l-md border ${
                searchState.mode === 'dsl'
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              DSL
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('nl')}
              className={`px-4 py-2 text-sm font-medium rounded-r-md border-t border-r border-b ${
                searchState.mode === 'nl'
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              Natural Language
            </button>
          </div>
        </div>

        {/* Derived Filter Display */}
        {searchState.derivedFilter && (
          <div className="flex items-center space-x-2 p-3 bg-blue-50 border border-blue-200 rounded-md">
            <span className="text-sm text-blue-700">Using filter:</span>
            <code className="text-sm bg-blue-100 text-blue-800 px-2 py-1 rounded">
              {searchState.derivedFilter}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(searchState.derivedFilter!)}
              className="text-blue-600 hover:text-blue-800 text-sm"
              title="Copy filter"
            >
              📋
            </button>
          </div>
        )}

        {/* Search Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <label htmlFor="query" className="block text-sm font-medium text-gray-700 mb-1">
              {searchState.mode === 'dsl' ? 'DSL Query' : 'Natural Language Query'}
            </label>
            <input
              type="text"
              id="query"
              value={searchState.query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={placeholder}
              className="input-field"
              disabled={loading}
            />
          </div>
          
          <div>
            <label htmlFor="limit" className="block text-sm font-medium text-gray-700 mb-1">
              Limit
            </label>
            <input
              type="number"
              id="limit"
              value={searchState.limit}
              onChange={(e) => handleLimitChange(parseInt(e.target.value) || 20)}
              min="1"
              max="100"
              className="input-field"
              disabled={loading}
            />
          </div>
        </div>

        {/* Quick Chips */}
        <div className="flex flex-wrap gap-2">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.query}
              type="button"
              onClick={() => handleQuickChip(chip.query)}
              disabled={loading}
              className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Help Section */}
        <div className="border-t border-gray-200 pt-4">
          <button
            type="button"
            onClick={() => setShowHelp(!showHelp)}
            className="text-sm text-gray-600 hover:text-gray-800 flex items-center space-x-1"
          >
            <span>{showHelp ? 'Hide' : 'Show'} DSL help</span>
            <span className="text-xs">{showHelp ? '▼' : '▶'}</span>
          </button>
          
          {showHelp && (
            <div className="mt-2 p-3 bg-gray-50 rounded-md">
              <div className="text-sm text-gray-700 space-y-1">
                {DSL_HELP.map((help) => (
                  <div key={help} className="font-mono text-xs">{help}</div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Search Button */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSearch}
            disabled={loading}
            className="btn-primary disabled:opacity-50"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>
    </div>
  );
}
