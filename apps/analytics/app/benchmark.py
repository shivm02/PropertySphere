from __future__ import annotations
import json, random, time
from app.analytics_engine import compute_portfolio_analytics
from app.geo_engine import haversine_km, search_listings_geo
from app.models import GeoListingItem, GeoSearchRequest, MaintenanceCostInput, PortfolioAnalyticsRequest, RentLedgerInput, UnitFinancialInput


def run_benchmarks() -> dict:
    random.seed(42)
    known_dist = haversine_km(12.9784, 77.6408, 12.9352, 77.6245)
    assert 4.5 <= known_dist <= 5.5
    neighborhoods = ["Indiranagar", "Koramangala", "Whitefield", "HSR Layout", "Jayanagar", "Sadashivanagar"]
    listings = [
        GeoListingItem(
            listing_id=f"lst-{i}", property_id=f"prop-{i // 4}", unit_id=f"unit-{i}",
            title=f"Residence {i}", neighborhood=neighborhoods[i % len(neighborhoods)], city="Bengaluru",
            property_type="APARTMENT" if i % 3 else "VILLA", bedrooms=(i % 4) + 1, bathrooms=float((i % 3) + 1),
            area_sqft=900.0 + (i % 15) * 120.0, monthly_rent=32000.0 + (i % 25) * 3500.0,
            latitude=12.90 + random.uniform(0.0, 0.16), longitude=77.55 + random.uniform(0.0, 0.22),
            amenities=["Parking", "Power Backup", "Security"] + (["Gym"] if i % 2 == 0 else []),
        )
        for i in range(10000)
    ]
    t0 = time.perf_counter()
    geo_res = search_listings_geo(GeoSearchRequest(center_lat=12.9716, center_lng=77.6300, radius_km=6.0, min_bedrooms=2, max_rent=90000.0, sort_by="value_score", listings=listings))
    geo_ms = round((time.perf_counter() - t0) * 1000, 2)

    units = [UnitFinancialInput(unit_id=f"u-{i}", property_id=f"p-{i // 10}", neighborhood=neighborhoods[i % len(neighborhoods)], status="OCCUPIED" if i % 10 != 0 else "AVAILABLE", monthly_rent=45000.0 + (i % 10) * 4000.0, area_sqft=1250.0) for i in range(2000)]
    ledger = [RentLedgerInput(schedule_id=f"s-{i}", unit_id=f"u-{i}", due_amount=50000.0, paid_amount=50000.0 if i % 12 != 0 else 15000.0, days_overdue=0 if i % 12 != 0 else (i % 75) + 1, status="PAID" if i % 12 != 0 else "OVERDUE") for i in range(2000)]
    maint = [MaintenanceCostInput(request_id=f"m-{i}", property_id=f"p-{i % 200}", category="PLUMBING", cost=4500.0 + (i % 5) * 1200.0, status="RESOLVED") for i in range(500)]
    t1 = time.perf_counter()
    an_res = compute_portfolio_analytics(PortfolioAnalyticsRequest(portfolio_name="Benchmark 2000-Unit Portfolio", units=units, rent_ledger=ledger, maintenance_records=maint))
    an_ms = round((time.perf_counter() - t1) * 1000, 2)
    return {
        "haversine_known_km": round(known_dist, 3), "geo_10k_listings_ms": geo_ms, "geo_matched_count": geo_res.total_matched,
        "analytics_2k_units_ms": an_ms, "analytics_occupancy_pct": an_res.occupancy_rate_pct, "analytics_blended_valuation": an_res.valuation.blended_valuation,
    }


if __name__ == "__main__":
    print(json.dumps(run_benchmarks(), indent=2))
