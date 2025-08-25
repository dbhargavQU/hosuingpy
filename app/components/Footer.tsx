'use client';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://127.0.0.1:8000';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200 mt-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col sm:flex-row justify-between items-center space-y-2 sm:space-y-0">
          <div className="text-sm text-gray-500">
            API: {API_BASE}
          </div>
          <div className="flex items-center space-x-4">
            <a
              href={`${API_BASE}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary-600 hover:text-primary-800 transition-colors"
            >
              API Documentation
            </a>
            <span className="text-gray-300">|</span>
            <span className="text-sm text-gray-500">
              Land Dev Search v0.1.0
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
