from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_portfolio_analytics_success():
    payload = {
        "portfolio_name": "Indiranagar Core",
        "units": [
            {"unit_id": "u1", "property_id": "p1", "neighborhood": "Indiranagar", "status": "OCCUPIED", "monthly_rent": 60000, "area_sqft": 1400},
            {"unit_id": "u2", "property_id": "p1", "neighborhood": "Indiranagar", "status": "OCCUPIED", "monthly_rent": 40000, "area_sqft": 1000},
            {"unit_id": "u3", "property_id": "p2", "neighborhood": "Koramangala", "status": "AVAILABLE", "monthly_rent": 50000, "area_sqft": 1200},
        ],
        "rent_ledger": [
            {"schedule_id": "s1", "unit_id": "u1", "due_amount": 60000, "paid_amount": 60000, "days_overdue": 0, "status": "PAID"},
            {"schedule_id": "s2", "unit_id": "u2", "due_amount": 40000, "paid_amount": 10000, "days_overdue": 45, "status": "OVERDUE"},
        ],
        "maintenance_records": [{"request_id": "m1", "property_id": "p1", "category": "HVAC", "cost": 25000, "status": "RESOLVED"}],
    }
    res = client.post("/v1/analytics/portfolio", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["occupancy_rate_pct"] == 66.67
    assert body["arrears"]["bucket_31_60_days"] == 30000.0
    assert body["valuation"]["blended_valuation"] > 0


def test_portfolio_analytics_empty_boundary():
    res = client.post("/v1/analytics/portfolio", json={"portfolio_name": "Empty", "units": []})
    assert res.status_code == 200
    assert res.json()["occupancy_rate_pct"] == 0.0


def test_portfolio_analytics_invalid_negative_rent():
    res = client.post("/v1/analytics/portfolio", json={"units": [{"unit_id": "u1", "property_id": "p1", "neighborhood": "Indiranagar", "status": "OCCUPIED", "monthly_rent": -500, "area_sqft": 1000}]})
    assert res.status_code == 422
