#!/bin/bash

# Land Dev Search Frontend Setup Script

echo "🚀 Setting up Land Dev Search Frontend..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env.local if it doesn't exist
if [ ! -f .env.local ]; then
    echo "🔧 Creating .env.local file..."
    cat > .env.local << EOF
# Land Dev Search Frontend Environment Variables
NEXT_PUBLIC_API_BASE=http://127.0.0.1:8000
EOF
    echo "✅ Created .env.local with default settings"
else
    echo "✅ .env.local already exists"
fi

# Check if backend is running
echo "🔍 Checking backend availability..."
if curl -s http://127.0.0.1:8000/ > /dev/null 2>&1; then
    echo "✅ Backend is running at http://127.0.0.1:8000"
else
    echo "⚠️  Backend is not running at http://127.0.0.1:8000"
    echo "   Make sure your FastAPI backend is started before running the frontend"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Start your FastAPI backend: python app.py --ui --port 8000"
echo "2. Start the frontend: npm run dev"
echo "3. Open http://localhost:3000 in your browser"
echo ""
echo "For more information, see README.md"
