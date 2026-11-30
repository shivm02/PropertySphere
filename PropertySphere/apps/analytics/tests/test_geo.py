from fastapi.testclient import TestClient
from app.main import app
from app.geo_engine import haversine_km

client = TestClient(app)

SAMPLE_LISTINGS = [
    {"listing_id": "l1", "property_id": "p1", "unit_id": "u1", "title": "100ft Road Loft", "neighborhood": "Indiranagar", "city": "Bengaluru", "property_type": "APARTMENT", "bedrooms": 2, "bathrooms": 2.0, "area_sqft": 1350, "monthly_rent": 68000, "latitude": 12.9784, "longitude": 77.6408, "amenities": ["Parking", "Power Backup"], "status": "PUBLISHED"},
    {"listing_id": "l2", "property_id": "p2", "unit_id": "u2", "title": "3rd Block Villa", "neighborhood": "Koramangala", "city": "Bengaluru", "property_type": "VILLA", "bedrooms": 3, "bathrooms": 3.0, "area_sqft": 2400, "monthly_rent": 125000, "latitude": 12.9279, "longitude": 77.6271, "amenities": ["Parking", "Garden"], "status": "PUBLISHED"},
    {"listing_id": "l3", "property_id": "p3", "unit_id": "u3", "title": "Whitefield Studio", "neighborhood": "Whitefield", "city": "Bengaluru", "property_type": "STUDIO", "bedrooms": 1, "bathrooms": 1.0, "area_sqft": 650, "monthly_rent": 28000, "latitude": 12.9698, "longitude": 77.7500, "amenities": ["Security"], "status": "PUBLISHED"},
]


def test_geo_search_radius_and_area_analytics():
    res = client.post("/v1/geo/search", json={"center_lat": 12.9784, "center_lng": 77.6408, "radius_km": 7.0, "sort_by": "distance", "listings": SAMPLE_LISTINGS})
    assert res.status_code == 200
    body = res.json()
    assert body["total_matched"] == 2
    assert body["results"][0]["listing_id"] == "l1"
    assert len(body["area_analytics"]) == 2


def test_geo_search_invalid_rent_range():
    res = client.post("/v1/geo/search", json={"center_lat": 12.9784, "center_lng": 77.6408, "radius_km": 10.0, "min_rent": 90000, "max_rent": 40000, "listings": SAMPLE_LISTINGS})
    assert res.status_code == 422


def test_geo_distance_endpoint_and_bounds():
    ok = client.get("/v1/geo/distance", params={"lat1": 12.9784, "lng1": 77.6408, "lat2": 12.9279, "lng2": 77.6271})
    assert ok.status_code == 200
    assert 5.0 < ok.json()["distance_km"] < 6.5
    bad = client.get("/v1/geo/distance", params={"lat1": 120.0, "lng1": 77.6, "lat2": 12.9, "lng2": 77.6})
    assert bad.status_code == 422


def test_haversine_zero_distance():
    assert haversine_km(12.97, 77.59, 12.97, 77.59) == 0.0
