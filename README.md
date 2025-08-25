# Land Development Search

A web application for searching and analyzing land development opportunities. Features include parcel filtering by acreage and zoning, scoring algorithms, and an interactive map interface.

## Features

- 🔍 **Search & Filter**: Query parcels by acreage, zoning, and other criteria
- 🗺️ **Interactive Map**: Visualize parcels on an interactive map
- 📊 **Scoring System**: Automatic scoring based on parcel characteristics
- 🤖 **Natural Language**: AI-powered natural language search (optional)
- 📱 **Modern UI**: Clean, responsive web interface built with Next.js

## Quick Start (Sample Data)

### 1. Install Dependencies

```bash
# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install Python dependencies
pip install -r requirements.txt
```

### 2. Run with Sample Data

```bash
# Option 1: Use the convenience script
python run_sample.py

# Option 2: Run directly
python app.py --ui --port 8000 --sample
```

### 3. Start the Frontend (Optional)

```bash
# Install Node.js dependencies
npm install

# Start the Next.js development server
npm run dev
```

### 4. Access the Application

- **Backend API**: http://127.0.0.1:8000
- **API Documentation**: http://127.0.0.1:8000/docs
- **Frontend**: http://localhost:3000

## Using Real Data

### Shapefile Setup

1. **Parcels Shapefile** (Required):
   - Place your `Parcels.shp` file in the project directory
   - Should contain: geometry, acres/area, title/name fields

2. **Zoning Shapefile** (Optional):
   - Place your `Zoning.shp` file in the project directory
   - Should contain: geometry, zoning classification fields

### Run with Real Data

```bash
# Using command line arguments
python app.py --ui --port 8000 --parcels Parcels.shp --zoning Zoning.shp

# Using environment variables
export PARCELS_SHP=Parcels.shp
export ZONING_SHP=Zoning.shp
python app.py --ui --port 8000
```

## Search Syntax

### DSL (Domain Specific Language)

```
# Acreage filters
acres=2..5          # Between 2 and 5 acres
acres>=5            # 5 or more acres
acres<=10           # 10 or fewer acres

# Zoning filters
zoning=LDR          # LDR zoning only
zoning=LDR,R1       # LDR or R1 zoning

# Combined filters
acres>=2 AND zoning=LDR
acres=1..5 OR zoning=R1
```

### Natural Language (with OpenAI)

Enable by setting your OpenAI API key:

```bash
export OPENAI_API_KEY=sk-your-key-here
```

Then use natural language queries like:
- "Find parcels between 2 and 5 acres with LDR zoning"
- "Show me large parcels over 10 acres"
- "Residential zoning parcels under 3 acres"

## API Endpoints

- `GET /` - Health check
- `POST /search` - Search parcels with filters
- `POST /geo` - Get GeoJSON for mapping
- `POST /chat` - Natural language search (requires OpenAI)

## CLI Mode

For command-line usage without the web interface:

```bash
# Interactive REPL
python app.py --repl --sample

# One-time search
python app.py --sample --limit 10
```

## Sample Data

When using `--sample`, the application generates 100 random parcels with:
- **Acreage**: 0.5 to 20 acres
- **Zoning**: LDR, R1, R2, URD-1, URD-2, C1, C2, I1, I2
- **Cities**: Springfield, Riverside, Oakdale, Fairview, Greenfield
- **States**: CA, TX, FL, NY, WA
- **Pricing**: $50K to $500K per acre

## Development

### Project Structure

```
├── app.py              # FastAPI backend
├── run_sample.py       # Convenience script
├── requirements.txt    # Python dependencies
├── package.json        # Node.js dependencies
├── app/                # Next.js frontend
│   ├── components/     # React components
│   ├── lib/           # API client and utilities
│   └── page.tsx       # Main page
└── *.shp              # Shapefile data (optional)
```

### Adding Features

1. **Backend**: Modify `app.py` to add new endpoints or filtering logic
2. **Frontend**: Update React components in `app/components/`
3. **API**: Extend the API client in `app/lib/api.ts`

## Troubleshooting

### Common Issues

1. **CORS Errors**: The backend includes CORS middleware, but ensure your frontend URL is correct
2. **Missing Dependencies**: Run `pip install -r requirements.txt`
3. **Shapefile Issues**: Ensure your shapefiles have valid geometries and required fields
4. **Port Conflicts**: Change the port with `--port 8001`

### Debug Mode

```bash
# Enable debug logging
export PYTHONPATH=.
python -m uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

## License

This project is open source. Feel free to modify and distribute according to your needs.
