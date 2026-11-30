from __future__ import annotations
from collections import defaultdict
from typing import Dict
from app.models import (
    ArrearsBucket,
    PortfolioAnalyticsRequest,
    PortfolioAnalyticsResponse,
    ValuationEstimate,
)


def compute_portfolio_analytics(payload: PortfolioAnalyticsRequest) -> PortfolioAnalyticsResponse:
    units = payload.units
    total_units = len(units)
    occupied_units = sum(1 for u in units if u.status == "OCCUPIED")
    available_units = sum(1 for u in units if u.status in ("AVAILABLE", "RESERVED"))
    maintenance_units = sum(1 for u in units if u.status == "MAINTENANCE")
    occupancy_rate_pct = round((occupied_units / total_units) * 100.0, 2) if total_units > 0 else 0.0

    monthly_scheduled_rent = round(sum(u.monthly_rent for u in units if u.status == "OCCUPIED"), 2)
    potential_monthly_rent = round(sum(u.monthly_rent for u in units), 2)
    annualized_gross_rent = round(monthly_scheduled_rent * 12.0, 2)
    annual_gross_potential_rent = round(potential_monthly_rent * 12.0, 2)

    b_0_30 = b_31_60 = b_61_plus = total_billed = 0.0
    for entry in payload.rent_ledger:
        total_billed += entry.due_amount
        outstanding = max(0.0, entry.due_amount - entry.paid_amount)
        if outstanding > 0 and (entry.status == "OVERDUE" or entry.days_overdue > 0):
            if entry.days_overdue <= 30:
                b_0_30 += outstanding
            elif entry.days_overdue <= 60:
                b_31_60 += outstanding
            else:
                b_61_plus += outstanding

    total_arrears = round(b_0_30 + b_31_60 + b_61_plus, 2)
    arrears_rate_pct = round((total_arrears / total_billed) * 100.0, 2) if total_billed > 0 else 0.0
    total_maintenance_cost = round(sum(m.cost for m in payload.maintenance_records), 2)
    maint_ratio = round((total_maintenance_cost / annualized_gross_rent) * 100.0, 2) if annualized_gross_rent > 0 else 0.0

    assumptions = payload.assumptions
    egi = annual_gross_potential_rent * (1.0 - assumptions.vacancy_allowance_pct / 100.0)
    operating_expenses = max(egi * (assumptions.operating_expense_ratio_pct / 100.0), total_maintenance_cost)
    estimated_noi = max(0.0, egi - operating_expenses)
    income_val = estimated_noi / (assumptions.market_cap_rate_pct / 100.0) if estimated_noi > 0 else 0.0
    grm_val = annual_gross_potential_rent * assumptions.grm_multiplier
    blended_val = (0.6 * income_val) + (0.4 * grm_val)

    supplied_asset_value = sum(u.estimated_market_value or 0.0 for u in units)
    asset_basis = supplied_asset_value if supplied_asset_value > 0 else blended_val
    gross_yield = round((annualized_gross_rent / asset_basis) * 100.0, 2) if asset_basis > 0 else 0.0
    net_operating_actual = max(0.0, annualized_gross_rent - total_maintenance_cost - (annualized_gross_rent * 0.12))
    net_yield = round((net_operating_actual / asset_basis) * 100.0, 2) if asset_basis > 0 else 0.0

    nb_stats: Dict[str, Dict[str, float]] = {}
    grouped = defaultdict(list)
    for u in units:
        grouped[u.neighborhood].append(u)
    for nb, nb_units in grouped.items():
        occ = sum(1 for u in nb_units if u.status == "OCCUPIED")
        nb_stats[nb] = {
            "unit_count": float(len(nb_units)),
            "occupancy_rate_pct": round((occ / len(nb_units)) * 100.0, 2),
            "avg_monthly_rent": round(sum(u.monthly_rent for u in nb_units) / len(nb_units), 2),
            "avg_rent_per_sqft": round(sum(u.monthly_rent / u.area_sqft for u in nb_units) / len(nb_units), 2),
        }

    return PortfolioAnalyticsResponse(
        portfolio_name=payload.portfolio_name,
        total_units=total_units,
        occupied_units=occupied_units,
        available_units=available_units,
        maintenance_units=maintenance_units,
        occupancy_rate_pct=occupancy_rate_pct,
        monthly_scheduled_rent=monthly_scheduled_rent,
        annualized_gross_rent=annualized_gross_rent,
        gross_rental_yield_pct=gross_yield,
        net_rental_yield_pct=net_yield,
        total_maintenance_cost=total_maintenance_cost,
        maintenance_cost_to_rent_ratio_pct=maint_ratio,
        arrears=ArrearsBucket(
            bucket_0_30_days=round(b_0_30, 2),
            bucket_31_60_days=round(b_31_60, 2),
            bucket_61_plus_days=round(b_61_plus, 2),
            total_arrears=total_arrears,
            arrears_rate_pct=arrears_rate_pct,
        ),
        valuation=ValuationEstimate(
            annual_gross_scheduled_rent=round(annual_gross_potential_rent, 2),
            effective_gross_income=round(egi, 2),
            estimated_annual_noi=round(estimated_noi, 2),
            income_approach_valuation=round(income_val, 2),
            grm_approach_valuation=round(grm_val, 2),
            blended_valuation=round(blended_val, 2),
            stated_assumptions=assumptions,
        ),
        neighborhood_breakdown=nb_stats,
    )
