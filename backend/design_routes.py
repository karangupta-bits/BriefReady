from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.design_discovery import (
    search_design_websites,
    capture_website_screenshot,
    search_individual_design_images,
)

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

router = APIRouter(prefix="/api/designs", tags=["Design Discovery"])


class DesignSearchRequest(BaseModel):
    style: str
    query: str = Field(default="", max_length=200)



@router.post("/search")
def search_designs(request: DesignSearchRequest):
    try:
        results = search_design_websites(
            style=request.style,
            query=request.query,
            limit=6,
        )

        return {
            "status": "success",
            "style": request.style,
            "count": len(results),
            "results": results,
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"Website discovery failed: {type(error).__name__}: {error}",
        )


class ScreenshotRequest(BaseModel):
    url: str


@router.post("/screenshot")
def get_design_screenshot(request: ScreenshotRequest):
    try:
        screenshot_url = capture_website_screenshot(request.url)

        return {
            "status": "success",
            "url": request.url,
            "screenshot_url": screenshot_url,
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"Screenshot capture failed: {type(error).__name__}: {error}",
        )



class DesignImageSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=200)
    source_url: str = Field(default="", max_length=2000)
    page: int = Field(default=1, ge=1)
    limit: int = Field(default=12, ge=1, le=24)


@router.post("/images")
def search_design_images(request: DesignImageSearchRequest):
    try:
        results = search_individual_design_images(
            query=request.query,
            limit=12,
        )

        return {
            "status": "success",
            "count": len(results),
            "results": results,
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"Design image discovery failed: {type(error).__name__}: {error}",
        )
