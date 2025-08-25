#!/usr/bin/env python3
# Land Development CLI + (optional) FastAPI UI with OpenAI helper
# - Shapefiles only (Parcels required, Zoning optional)
# - REPL for quick filters: acres, zoning; tiny scoring; nice table
# - Optional /chat UI endpoint that asks OpenAI to translate NL -> tiny filter language
#
# Env:
#   PARCELS_SHP=/path/to/Parcels.shp
#   ZONING_SHP=/path/to/Zoning.shp        (optional)
#   OPENAI_API_KEY=sk-...                 (optional, only if using --ui or /chat)
#
# Run (CLI/REPL):
#   python land_cli.py --repl --limit 20 --parcels /.../Parcels.shp --zoning /.../Zoning.shp
#   # or rely on PARCELS_SHP/ZONING_SHP env vars and just: python land_cli.py --repl
#
# Run (UI only):
#   python land_cli.py --ui --port 8000   (plus PARCELS_SHP env set)
#
# Try UI:
#   http://127.0.0.1:8000/          -> health
#   http://127.0.0.1:8000/docs      -> swagger
#   POST /chat  {"message":"find 2..5 acres zoning=LDR"}

import argparse
import os
import re
import random
from typing import Optional, List

import numpy as np
import pandas as pd
import geopandas as gpd

# ---------- sample data generation ----------
def create_sample_data(num_parcels: int = 100) -> pd.DataFrame:
    """Create sample land development data for testing"""
    print(f"Creating {num_parcels} sample parcels...")
    
    # Sample data ranges
    zoning_types = ["LDR", "R1", "R2", "URD-1", "URD-2", "C1", "C2", "I1", "I2"]
    cities = ["Springfield", "Riverside", "Oakdale", "Fairview", "Greenfield"]
    states = ["CA", "TX", "FL", "NY", "WA"]
    
    data = []
    for i in range(num_parcels):
        # Generate random parcel
        acres = round(random.uniform(0.5, 20.0), 2)
        price_per_acre = random.uniform(50000, 500000)
        price_usd = acres * price_per_acre if random.random() > 0.3 else None
        
        parcel = {
            "score": 0,  # Will be computed later
            "title": f"Parcel {i+1:03d}",
            "acres": acres,
            "price_usd": price_usd,
            "price_per_acre": price_per_acre,
            "zoning": random.choice(zoning_types),
            "city": random.choice(cities),
            "state": random.choice(states)
        }
        data.append(parcel)
    
    df = pd.DataFrame(data)
    df["score"] = df.apply(compute_score, axis=1)
    df.sort_values(["score", "acres"], ascending=[False, True], inplace=True)
    
    # Replace NaN values with None for JSON serialization
    df = df.replace([np.nan], [None])
    
    return df

# ---------- tiny utils ----------
def safe_str(val, default: str = "") -> str:
    return default if pd.isna(val) else str(val)

def safe_float(val, default: float = np.nan) -> float:
    try:
        if pd.isna(val):
            return default
        return float(val)
    except Exception:
        return default

def area_to_acres(area_value: float, gdf: Optional[gpd.GeoDataFrame]) -> float:
    if area_value is None or np.isnan(area_value):
        return np.nan
    # default assume meters^2 -> acres (we'll project if needed)
    return float(area_value) / 4046.8564224

# ---------- loading / normalization ----------
def load_layer(path: str) -> gpd.GeoDataFrame:
    gdf = gpd.read_file(path)
    gdf = gdf[~gdf.geometry.isna()].copy()
    return gdf

def ensure_acres(parcels: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    df = parcels.copy()
    lower = {c.lower(): c for c in df.columns}

    # if a usable acres column already exists
    for c in ("acres","acre","gis_acres","shape_area_ac","acres_calc"):
        if c in lower:
            df["acres"] = pd.to_numeric(df[lower[c]], errors="coerce")
            return df

    # raw area columns (varies by export), try to compute acres directly
    # if CRS is geographic (degrees), project first so geometry.area is m^2
    work = parcels
    if work.crs is None or not work.crs.is_projected:
        # world equal-area in meters
        work = work.to_crs(6933)
    df["acres"] = work.geometry.area.apply(lambda a: a / 4046.8564224)
    return df

def normalize_parcels(parcels: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    df = parcels.copy()
    lower = {c.lower(): c for c in df.columns}

    # title column (best-effort)
    for candidate in ("title","plan_name","plan","subdivision","name","label","maplotunit"):
        if candidate in lower:
            col = lower[candidate]
            df["title"] = df[col].astype(str).where(~df[col].isna(), "Parcel")
            break
    else:
        df["title"] = "Parcel"

    # ensure fields we print exist
    for want in ["city","state","zoning"]:
        if want not in df.columns:
            df[want] = pd.NA

    df = ensure_acres(df)
    if "price_usd" not in df.columns:
        df["price_usd"] = np.nan

    return df

def overlay_zoning(parcels: gpd.GeoDataFrame, zoning: Optional[gpd.GeoDataFrame]) -> gpd.GeoDataFrame:
    df = parcels.copy()
    if zoning is None or zoning.empty:
        if "zoning" not in df.columns:
            df["zoning"] = pd.NA
        return df

    # align CRS
    if parcels.crs and zoning.crs and parcels.crs != zoning.crs:
        zoning = zoning.to_crs(parcels.crs)

    # pick zoning col
    zcol = None
    for c in ("zoning","ZONE","zone","LABEL","label"):
        if c in zoning.columns:
            zcol = c
            break
    if not zcol:
        if "zoning" not in df.columns:
            df["zoning"] = pd.NA
        return df

    # spatial join then aggregate over parcel index
    sjoined = gpd.sjoin(df[["geometry"]], zoning[[zcol,"geometry"]], how="left", predicate="intersects")
    agg = (
        sjoined.groupby(sjoined.index)[zcol]
        .apply(lambda s: ", ".join(sorted(set(map(str, s.dropna())))) if s.notna().any() else pd.NA)
        .rename("zoning_overlay")
    )
    df = df.join(agg)
    # fill existing zoning with overlay where missing
    if "zoning" in df.columns:
        df["zoning"] = df["zoning"].where(df["zoning"].notna(), df["zoning_overlay"])
        df.drop(columns=["zoning_overlay"], inplace=True)
    else:
        df.rename(columns={"zoning_overlay":"zoning"}, inplace=True)
    return df

# ---------- scoring / filtering ----------
def compute_score(row: pd.Series) -> int:
    score = 50
    acres = safe_float(row.get("acres"))
    zoning = safe_str(row.get("zoning"))

    if not np.isnan(acres):
        if acres >= 1: score += 5
        if acres >= 2: score += 5
        if acres >= 5: score += 5

    if zoning:
        if any(tag in zoning.upper() for tag in ["LDR","R1","R2","URD"]):
            score += 3

    return max(0, min(100, int(score)))

def query_df(df: pd.DataFrame, q: str) -> pd.DataFrame:
    tokens = re.split(r"\s+(AND|OR)\s+", q.strip())
    masks: List[pd.Series] = []
    ops: List[str] = []

    def mask_for(term: str) -> pd.Series:
        term = term.strip()
        if not term:
            return pd.Series(True, index=df.index)

        m = re.match(r"^acres\s*=\s*(\d+(?:\.\d+)?)\.\.(\d+(?:\.\d+)?)$", term, flags=re.I)
        if m:
            lo, hi = float(m.group(1)), float(m.group(2))
            return df["acres"].between(lo, hi, inclusive="both")

        m = re.match(r"^acres\s*(>=|<=|=|>|<)\s*(\d+(?:\.\d+)?)$", term, flags=re.I)
        if m:
            op, num = m.group(1), float(m.group(2))
            if op == ">=": return df["acres"] >= num
            if op == "<=": return df["acres"] <= num
            if op == ">":  return df["acres"] >  num
            if op == "<":  return df["acres"] <  num
            if op == "=":  return df["acres"] == num

        m = re.match(r"^zoning\s*=\s*(.+)$", term, flags=re.I)
        if m:
            values = [v.strip().lower() for v in m.group(1).split(",") if v.strip()]
            if not values:
                return pd.Series(True, index=df.index)
            col = df["zoning"].astype(str).str.lower()
            mask = pd.Series(False, index=df.index)
            for v in values:
                mask = mask | col.str.contains(rf"\b{re.escape(v)}\b", na=False)
            return mask

        return pd.Series(True, index=df.index)

    for i, tok in enumerate(tokens):
        if i % 2 == 0:
            masks.append(mask_for(tok))
        else:
            ops.append(tok)

    out = masks[0] if masks else pd.Series(True, index=df.index)
    for op, m in zip(ops, masks[1:]):
        out = (out & m) if op == "AND" else (out | m)
    return df[out]

def print_table(df: pd.DataFrame, limit: int):
    show = df.copy()
    show["price_per_acre"] = np.where(
        (show.get("price_usd", np.nan).notna()) & (show["acres"] > 0),
        show["price_usd"] / show["acres"],
        np.nan,
    )
    cols = ["score","title","acres","price_usd","price_per_acre","zoning","city","state"]
    for c in cols:
        if c not in show.columns:
            show[c] = pd.NA
    show["acres"] = show["acres"].astype(float).round(2)
    show["price_per_acre"] = show["price_per_acre"].astype(float).round(0)
    print(show[cols].head(limit).to_string(index=False))

# ---------- data loader used by CLI + UI ----------
def prepare_dataframe(parcels_path: Optional[str], zoning_path: Optional[str], limit: int, use_sample: bool = False) -> pd.DataFrame:
    if use_sample:
        return create_sample_data(100)
    
    parcels_path = parcels_path or os.getenv("PARCELS_SHP")
    zoning_path  = zoning_path or os.getenv("ZONING_SHP")

    if not parcels_path or not os.path.exists(parcels_path):
        print("No parcels file found, using sample data...")
        return create_sample_data(100)

    print("Loading parcels…")
    parcels_gdf = load_layer(parcels_path)
    parcels_gdf = normalize_parcels(parcels_gdf)

    if zoning_path and os.path.exists(zoning_path):
        print("Overlaying zoning…")
        try:
            zoning_gdf = load_layer(zoning_path)
            parcels_gdf = overlay_zoning(parcels_gdf, zoning_gdf)
        except Exception as e:
            print(f"[WARN] Zoning overlay failed: {e}")

    parcels_gdf.replace([np.inf, -np.inf], np.nan, inplace=True)
    parcels_gdf["score"] = parcels_gdf.apply(compute_score, axis=1)

    df = pd.DataFrame(parcels_gdf.drop(columns="geometry", errors="ignore"))
    df.sort_values(["score","acres"], ascending=[False, True], inplace=True)
    
    # Replace NaN values with None for JSON serialization
    df = df.replace([np.nan], [None])
    
    return df

# ---------- optional UI (FastAPI + OpenAI) ----------
app = None  # will be created only if --ui is used

def build_app(df: pd.DataFrame):
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware
    from pydantic import BaseModel
    import httpx
    import json
    import os

    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
    OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    api = FastAPI(title="Land Dev UI")
    
    # Add CORS middleware
    api.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # In production, specify your frontend URL
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    class ChatIn(BaseModel):
        message: str
        limit: int = 20

    class SearchIn(BaseModel):
        q: str = ""
        limit: int = 20
        offset: int = 0

    class GeoIn(BaseModel):
        q: str = ""
        limit: int = 20
        offset: int = 0

    @api.get("/")
    def root():
        return {"ok": True, "rows": len(df)}

    @api.post("/search")
    def search(filters: SearchIn):
        q = filters.q or ""
        lim = int(filters.limit or 20)
        offset = int(filters.offset or 0)
        out = query_df(df, q) if q else df
        total_count = len(out)
        out = out.iloc[offset:offset+lim]
        return {"count": total_count, "rows": out.to_dict(orient="records")}

    @api.post("/geo")
    def geo(filters: GeoIn):
        """Return GeoJSON for mapping"""
        q = filters.q or ""
        lim = int(filters.limit or 20)
        offset = int(filters.offset or 0)
        
        # Filter the data
        out = query_df(df, q) if q else df
        total_count = len(out)
        out = out.iloc[offset:offset+lim]
        
        # Convert to GeoJSON
        features = []
        for idx, row in out.iterrows():
            # Create a simple point geometry for each parcel
            # In a real app, you'd use the actual geometry from the shapefile
            lat = random.uniform(34.0, 45.0)  # Sample coordinates
            lon = random.uniform(-120.0, -70.0)
            
            feature = {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [lon, lat]
                },
                "properties": {
                    "id": idx,
                    "title": row.get("title", "Parcel"),
                    "acres": row.get("acres", 0),
                    "zoning": row.get("zoning", ""),
                    "city": row.get("city", ""),
                    "state": row.get("state", ""),
                    "score": row.get("score", 0),
                    "price_usd": row.get("price_usd"),
                    "price_per_acre": row.get("price_per_acre")
                }
            }
            features.append(feature)
        
        return {
            "type": "FeatureCollection",
            "features": features
        }

    @api.post("/chat")
    async def chat(payload: ChatIn):
        """
        Ask OpenAI to turn plain-English into our tiny filter language.
        Examples it should emit: 'acres=2..5 AND zoning=LDR'
        """
        if not OPENAI_API_KEY:
            return {"error": "OPENAI_API_KEY not set", "hint": "Set env var to enable LLM."}

        system = (
            "You convert a user's natural-language land request into a SHORT filter for this DSL:\n"
            "- 'acres=MIN..MAX' or comparisons like 'acres>=N'\n"
            "- 'zoning=CODE[,CODE...]' (codes like LDR, R1, URD-1)\n"
            "- Combine with AND/OR (uppercase)\n"
            "Only output the filter string. No commentary."
        )
        user = payload.message
        body = {
            "model": OPENAI_MODEL,
            "input": f"{system}\n\nUser: {user}",
            "temperature": 0.2,
        }
        headers = {"Authorization": f"Bearer {OPENAI_API_KEY}", "Content-Type": "application/json"}

        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post("https://api.openai.com/v1/responses", headers=headers, json=body)
            if r.status_code != 200:
                return {"error": f"OpenAI error {r.status_code}", "body": r.text}
            data = r.json()
            # Responses API common field:
            filt = data.get("output_text") or ""
            filt = (filt or "").strip()

        # Run the filter locally
        try:
            out = query_df(df, filt) if filt else df
            rows = out.head(payload.limit).to_dict(orient="records")
            return {"filter": filt, "count": len(out), "rows": rows}
        except Exception as e:
            return {"filter": filt, "error": str(e)}

    return api

# ---------- main ----------
def main():
    import uvicorn

    ap = argparse.ArgumentParser(description="Land Development CLI + optional UI")
    ap.add_argument("--parcels", help="Path to Parcels.shp (or set PARCELS_SHP)")
    ap.add_argument("--zoning",  help="Path to Zoning.shp (or set ZONING_SHP)")
    ap.add_argument("--limit", type=int, default=20, help="Rows to display")
    ap.add_argument("--repl", action="store_true", help="Start CLI REPL")
    ap.add_argument("--ui",   action="store_true", help="Start FastAPI UI (LLM optional)")
    ap.add_argument("--port", type=int, default=8000, help="UI port")
    ap.add_argument("--sample", action="store_true", help="Use sample data instead of shapefiles")
    args = ap.parse_args()

    df = prepare_dataframe(args.parcels, args.zoning, args.limit, args.sample)

    if args.ui:
        global app
        app = build_app(df)
        # run the server; if you also want REPL, open a second terminal
        uvicorn.run(app, host="127.0.0.1", port=args.port, reload=False)
        return

    if not args.repl:
        print_table(df, args.limit)
        return

    # REPL
    print("Land CLI — type 'quit' to exit")
    while True:
        try:
            q = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not q:
            continue
        if q.lower() in {"quit", "exit"}:
            break
        try:
            out = query_df(df, q)
            if out.empty:
                print("(no matches)")
                continue
            out = out.sort_values(["score","acres"], ascending=[False, True])
            print_table(out, args.limit)
        except Exception as e:
            print(f"[ERR] {e}")

if __name__ == "__main__":
    main()

