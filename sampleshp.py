import geopandas as gpd
from shapely.geometry import Polygon

# --- Parcels ---
polygons = [
    Polygon([(0,0), (0,100), (100,100), (100,0)]),
    Polygon([(120,0), (120,100), (220,100), (220,0)]),
    Polygon([(0,120), (0,220), (100,220), (100,120)]),
]
data = {
    "title": ["Parcel A", "Parcel B", "Parcel C"],
    "city": ["Testville", "Testville", "Sampletown"],
    "state": ["TS", "TS", "SM"],
    "zoning": ["LDR", "R1", "URD-1"],
    "price_usd": [100000, 200000, 150000],
}
gdf = gpd.GeoDataFrame(data, geometry=polygons, crs="EPSG:3857")
gdf.to_file("Parcels.shp")

# --- Zoning (optional but nice) ---
zones = [
    Polygon([(-50,-50), (-50,150), (150,150), (150,-50)]),
    Polygon([(150,-50), (150,150), (270,150), (270,-50)]),
]
zgdf = gpd.GeoDataFrame({"ZONE": ["LDR", "R1"]}, geometry=zones, crs="EPSG:3857")
zgdf.to_file("Zoning.shp")

print("Created Parcels.shp and Zoning.shp")