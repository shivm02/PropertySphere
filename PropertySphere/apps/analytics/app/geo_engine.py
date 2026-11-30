from __future__ import annotations
import math
from collections import defaultdict
from statistics import median
from typing import List, Tuple
from app.models import AreaAnalyticsSummary, GeoListingResult, GeoSearchRequest, GeoSearchResponse

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    return EARTH_RADIUS_KM * 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def bounding_box(lat: float, lng: float, radius_km: float) -> Tuple[float, float, float, float]:
    lat_delta = math.degrees(radius_km / EARTH_RADIUS_KM)
    cos_lat = max(0.01, math.cos(math.radians(lat)))
    lng_delta = math.degrees(radius_km / (EARTH_RADIUS_KM * cos_lat))
    return (max(-90.0, lat - lat_delta), min(90.0, lat + lat_delta), max(-180.0, lng - lng_delta), min(180.0, lng + lng_delta))


def search_listings_geo(req: GeoSearchRequest) -> GeoSearchResponse:
    min_lat, max_lat, min_lng, max_lng = bounding_box(req.center_lat, req.center_lng, req.radius_km)
    req_amenities = {a.strip().lower() for a in req.required_amenities if a.strip()}

    matched: List[GeoListingResult] = []
    for item in req.listings:
        if item.status != "PUBLISHED":
            continue
        if not (min_lat <= item.latitude <= max_lat and min_lng <= item.longitude <= max_lng):
            continue
        if req.min_rent is not None and item.monthly_rent < req.min_rent:
            continue
        if req.max_rent is not None and item.monthly_rent > req.max_rent:
            continue
        if req.min_bedrooms is not None and item.bedrooms < req.min_bedrooms:
            continue
        if req.property_type and item.property_type.lower() != req.property_type.lower():
            continue
        if req.neighborhood and req.neighborhood.lower() not in item.neighborhood.lower():
            continue
        if req_amenities and not req_amenities.issubset({a.strip().lower() for a in item.amenities}):
            continue

        dist = haversine_km(req.center_lat, req.center_lng, item.latitude, item.longitude)
        if dist > req.radius_km:
            continue

        rent_psf = item.monthly_rent / item.area_sqft
        proximity_factor = max(0.0, 1.0 - (dist / max(req.radius_km, 0.1)))
        efficiency_factor = max(0.0, min(1.0, 1.0 - ((rent_psf - 20.0) / 140.0)))
        amenity_factor = min(1.0, len(item.amenities) / 6.0)
        value_score = round((0.45 * proximity_factor + 0.40 * efficiency_factor + 0.15 * amenity_factor) * 100.0, 2)

        matched.append(GeoListingResult(
            listing_id=item.listing_id, property_id=item.property_id, unit_id=item.unit_id,
            title=item.title, neighborhood=item.neighborhood, property_type=item.property_type,
            bedrooms=item.bedrooms, bathrooms=item.bathrooms, area_sqft=item.area_sqft,
            monthly_rent=item.monthly_rent, rent_per_sqft=round(rent_psf, 2),
            latitude=item.latitude, longitude=item.longitude, distance_km=round(dist, 3),
            value_score=value_score, amenities=item.amenities,
        ))

    if req.sort_by == "distance":
        matched.sort(key=lambda r: (r.distance_km, r.monthly_rent))
    elif req.sort_by == "rent_asc":
        matched.sort(key=lambda r: (r.monthly_rent, r.distance_km))
    elif req.sort_by == "rent_desc":
        matched.sort(key=lambda r: (-r.monthly_rent, r.distance_km))
    elif req.sort_by == "value_score":
        matched.sort(key=lambda r: (-r.value_score, r.distance_km))

    grouped = defaultdict(list)
    for r in matched:
        grouped[r.neighborhood].append(r)

    area_summaries = [
        AreaAnalyticsSummary(
            neighborhood=nb,
            listing_count=len(items),
            avg_monthly_rent=round(sum(x.monthly_rent for x in items) / len(items), 2),
            median_monthly_rent=round(float(median([x.monthly_rent for x in items])), 2),
            avg_rent_per_sqft=round(sum(x.rent_per_sqft for x in items) / len(items), 2),
            avg_distance_km=round(sum(x.distance_km for x in items) / len(items), 3),
        )
        for nb, items in sorted(grouped.items())
    ]

    return GeoSearchResponse(
        center_lat=req.center_lat, center_lng=req.center_lng, radius_km=req.radius_km,
        total_evaluated=len(req.listings), total_matched=len(matched),
        methodology="Bounding-box prefilter + WGS-84 Haversine spherical distance (R=6371.0088 km)",
        results=matched, area_analytics=area_summaries,
    )
