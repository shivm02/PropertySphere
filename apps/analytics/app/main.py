from __future__ import annotations
import logging, time, uuid
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from app.analytics_engine import compute_portfolio_analytics
from app.geo_engine import haversine_km, search_listings_geo
from app.models import GeoSearchRequest, GeoSearchResponse, PortfolioAnalyticsRequest, PortfolioAnalyticsResponse

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("propertysphere.analytics")

app = FastAPI(title="PropertySphere Analytics & Geospatial Search Service", version="1.0.0")
METRICS = {"requests_total": 0, "analytics_calls": 0, "geo_calls": 0}


@app.middleware("http")
async def correlation_and_metrics(request: Request, call_next):
    req_id = request.headers.get("x-request-id") or str(uuid.uuid4())
    start = time.perf_counter()
    METRICS["requests_total"] += 1
    try:
        response = await call_next(request)
    except Exception:
        logger.exception('{"event":"unhandled_error","request_id":"%s"}', req_id)
        return JSONResponse(status_code=500, content={"error": {"code": "INTERNAL_ERROR", "message": "Unexpected analytics error", "requestId": req_id}})
    response.headers["x-request-id"] = req_id
    logger.info('{"event":"http_request","request_id":"%s","method":"%s","path":"%s","status":%d,"duration_ms":%.2f}', req_id, request.method, request.url.path, response.status_code, (time.perf_counter() - start) * 1000)
    return response


@app.get("/health")
def health():
    return {"status": "ok", "service": "propertysphere-analytics", "version": "1.0.0"}


@app.get("/ready")
def ready():
    return {"status": "ready", "service": "propertysphere-analytics"}


@app.get("/metrics")
def metrics():
    return METRICS


@app.post("/v1/analytics/portfolio", response_model=PortfolioAnalyticsResponse)
def portfolio_analytics(payload: PortfolioAnalyticsRequest):
    METRICS["analytics_calls"] += 1
    return compute_portfolio_analytics(payload)


@app.post("/v1/geo/search", response_model=GeoSearchResponse)
def geo_search(payload: GeoSearchRequest):
    METRICS["geo_calls"] += 1
    return search_listings_geo(payload)


@app.get("/v1/geo/distance")
def geo_distance(lat1: float, lng1: float, lat2: float, lng2: float):
    if not (-90 <= lat1 <= 90 and -90 <= lat2 <= 90 and -180 <= lng1 <= 180 and -180 <= lng2 <= 180):
        return JSONResponse(status_code=422, content={"error": {"code": "INVALID_COORDINATES", "message": "Latitude must be [-90,90] and longitude [-180,180]"}})
    return {"distance_km": round(haversine_km(lat1, lng1, lat2, lng2), 4), "formula": "WGS-84 Haversine"}
