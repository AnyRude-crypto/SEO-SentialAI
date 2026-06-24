"""
Categories API - Predefined competitive categories with URLs.

GET /api/categories — Get all configured categories with my URL + competitor URLs
"""
from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/api/categories", tags=["categories"])


class CategoryUrl(BaseModel):
    url: str
    label: str = ""


class Category(BaseModel):
    id: str
    name: str
    my_url: str
    competitors: list[CategoryUrl]


# ─── Predefined Categories ────────────────────────────────────────────────────

CATEGORIES: list[Category] = [
    Category(
        id="vehicle-info",
        name="Vehicle Info",
        my_url="https://www.pbwheels.com/parivahan/rto/vehicle-owner-details/",
        competitors=[
            CategoryUrl(url="https://carinfo.app", label="CarInfo"),
            CategoryUrl(url="https://ackodrive.com", label="AckoDrive"),
            CategoryUrl(url="https://challanpay.in", label="ChallanPay"),
            CategoryUrl(url="https://vehicleinfo.app", label="VehicleInfo"),
            CategoryUrl(url="https://www.policybazaar.com/rto/", label="PolicyBazaar RTO"),
        ],
    ),
    Category(
        id="car-service",
        name="Car Service",
        my_url="https://www.pbwheels.com/",
        competitors=[
            CategoryUrl(url="https://gomechanic.in/", label="GoMechanic"),
            CategoryUrl(url="https://www.gaadizo.com/", label="Gaadizo"),
            CategoryUrl(url="https://www.carvaidya.com/", label="CarVaidya"),
            CategoryUrl(url="https://www.pitcrew.co.in/", label="PitCrew"),
            CategoryUrl(url="https://www.gaadimech.com/", label="GaadiMech"),
            CategoryUrl(url="https://www.zoopgo.com/", label="ZoopGo"),
            CategoryUrl(url="https://roadserve.in/", label="RoadServe"),
            CategoryUrl(url="https://gobumpr.com/", label="GoBumpr"),
            CategoryUrl(url="https://vehiclecare.in/gurgaon", label="VehicleCare"),
        ],
    ),
]


@router.get("", response_model=list[Category])
async def get_categories():
    """Return all configured competitive analysis categories."""
    return CATEGORIES
