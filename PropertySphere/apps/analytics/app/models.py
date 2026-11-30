from __future__ import annotations
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class UnitFinancialInput(BaseModel):
    unit_id: str = Field(..., min_length=1)
    property_id: str = Field(..., min_length=1)
    neighborhood: str = Field(..., min_length=1)
    status: Literal["AVAILABLE", "RESERVED", "OCCUPIED", "MAINTENANCE"]
    monthly_rent: float = Field(..., ge=0)
    estimated_market_value: Optional[float] = Field(default=None, ge=0)
    area_sqft: float = Field(..., gt=0)


class RentLedgerInput(BaseModel):
    schedule_id: str
    unit_id: str
    due_amount: float = Field(..., ge=0)
    paid_amount: float = Field(..., ge=0)
    days_overdue: int = Field(default=0, ge=0)
    status: Literal["PENDING", "PARTIAL", "PAID", "OVERDUE"]


class MaintenanceCostInput(BaseModel):
    request_id: str
    property_id: str
    unit_id: Optional[str] = None
    category: str
    cost: float = Field(..., ge=0)
    status: Literal["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"]


class ValuationAssumptions(BaseModel):
    market_cap_rate_pct: float = Field(default=5.2, gt=0.5, le=25.0)
    operating_expense_ratio_pct: float = Field(default=28.0, ge=0.0, le=80.0)
    vacancy_allowance_pct: float = Field(default=5.0, ge=0.0, le=50.0)
    grm_multiplier: float = Field(default=16.5, gt=1.0, le=40.0)


class PortfolioAnalyticsRequest(BaseModel):
    portfolio_name: str = Field(default="PropertySphere Portfolio", min_length=1)
    units: List[UnitFinancialInput] = Field(default_factory=list)
    rent_ledger: List[RentLedgerInput] = Field(default_factory=list)
    maintenance_records: List[MaintenanceCostInput] = Field(default_factory=list)
    assumptions: ValuationAssumptions = Field(default_factory=ValuationAssumptions)


class ArrearsBucket(BaseModel):
    bucket_0_30_days: float
    bucket_31_60_days: float
    bucket_61_plus_days: float
    total_arrears: float
    arrears_rate_pct: float


class ValuationEstimate(BaseModel):
    annual_gross_scheduled_rent: float
    effective_gross_income: float
    estimated_annual_noi: float
    income_approach_valuation: float
    grm_approach_valuation: float
    blended_valuation: float
    stated_assumptions: ValuationAssumptions


class PortfolioAnalyticsResponse(BaseModel):
    portfolio_name: str
    total_units: int
    occupied_units: int
    available_units: int
    maintenance_units: int
    occupancy_rate_pct: float
    monthly_scheduled_rent: float
    annualized_gross_rent: float
    gross_rental_yield_pct: float
    net_rental_yield_pct: float
    total_maintenance_cost: float
    maintenance_cost_to_rent_ratio_pct: float
    arrears: ArrearsBucket
    valuation: ValuationEstimate
    neighborhood_breakdown: Dict[str, Dict[str, float]]


class GeoListingItem(BaseModel):
    listing_id: str
    property_id: str
    unit_id: str
    title: str
    neighborhood: str
    city: str
    property_type: str
    bedrooms: int = Field(..., ge=0)
    bathrooms: float = Field(..., ge=0)
    area_sqft: float = Field(..., gt=0)
    monthly_rent: float = Field(..., ge=0)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    amenities: List[str] = Field(default_factory=list)
    status: str = "PUBLISHED"


class GeoSearchRequest(BaseModel):
    center_lat: float = Field(..., ge=-90.0, le=90.0)
    center_lng: float = Field(..., ge=-180.0, le=180.0)
    radius_km: float = Field(default=10.0, gt=0.0, le=200.0)
    min_rent: Optional[float] = Field(default=None, ge=0)
    max_rent: Optional[float] = Field(default=None, ge=0)
    min_bedrooms: Optional[int] = Field(default=None, ge=0)
    property_type: Optional[str] = None
    neighborhood: Optional[str] = None
    required_amenities: List[str] = Field(default_factory=list)
    sort_by: Literal["distance", "rent_asc", "rent_desc", "value_score"] = "distance"
    listings: List[GeoListingItem] = Field(default_factory=list)

    @field_validator("max_rent")
    @classmethod
    def check_rent_bounds(cls, v: Optional[float], info):
        min_r = info.data.get("min_rent")
        if v is not None and min_r is not None and v < min_r:
            raise ValueError("max_rent must be greater than or equal to min_rent")
        return v


class GeoListingResult(BaseModel):
    listing_id: str
    property_id: str
    unit_id: str
    title: str
    neighborhood: str
    property_type: str
    bedrooms: int
    bathrooms: float
    area_sqft: float
    monthly_rent: float
    rent_per_sqft: float
    latitude: float
    longitude: float
    distance_km: float
    value_score: float
    amenities: List[str]


class AreaAnalyticsSummary(BaseModel):
    neighborhood: str
    listing_count: int
    avg_monthly_rent: float
    median_monthly_rent: float
    avg_rent_per_sqft: float
    avg_distance_km: float


class GeoSearchResponse(BaseModel):
    center_lat: float
    center_lng: float
    radius_km: float
    total_evaluated: int
    total_matched: int
    methodology: str
    results: List[GeoListingResult]
    area_analytics: List[AreaAnalyticsSummary]
