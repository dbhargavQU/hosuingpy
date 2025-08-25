#!/usr/bin/env python3
"""
Simple script to run the Land Development Search application with sample data.
This will start the FastAPI server with 100 sample parcels for testing.
"""

import subprocess
import sys
import os

def main():
    print("🚀 Starting Land Development Search with Sample Data")
    print("=" * 50)
    
    # Check if we're in a virtual environment
    if not hasattr(sys, 'real_prefix') and not (hasattr(sys, 'base_prefix') and sys.base_prefix != sys.prefix):
        print("⚠️  Warning: It's recommended to run this in a virtual environment")
        print("   Create one with: python -m venv .venv && source .venv/bin/activate")
        print()
    
    # Check if required packages are installed
    try:
        import fastapi
        import uvicorn
        import pandas
        import geopandas
        import shapely
    except ImportError as e:
        print(f"❌ Missing required package: {e}")
        print("   Install with: pip install fastapi uvicorn pandas geopandas shapely")
        return 1
    
    # Run the application with sample data
    cmd = [
        sys.executable, "app.py",
        "--ui",
        "--port", "8000",
        "--sample"
    ]
    
    print("📊 Using sample data (100 parcels)")
    print("🌐 Starting server on http://127.0.0.1:8000")
    print("📖 API docs at http://127.0.0.1:8000/docs")
    print("🔍 Frontend at http://localhost:3000 (if running)")
    print()
    print("Press Ctrl+C to stop the server")
    print("=" * 50)
    
    try:
        subprocess.run(cmd, check=True)
    except KeyboardInterrupt:
        print("\n👋 Server stopped")
    except subprocess.CalledProcessError as e:
        print(f"❌ Error running server: {e}")
        return 1
    
    return 0

if __name__ == "__main__":
    sys.exit(main())
