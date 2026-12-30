from backend.design_routes import router as design_router
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from fastapi.middleware.cors import CORSMiddleware

from backend.schemas import AnalyzeRequest, AnalyzeResponse
from backend.analyzer import analyze_project_request
from backend.intent_checker import generate_intent_checks


app = FastAPI(
    title="BriefReady API",
    description="AI-powered Project Brief Review System",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return FileResponse(Path(__file__).resolve().parent.parent / "frontend" / "index.html")


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "application": "BriefReady"
    }


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze_request(request: AnalyzeRequest):
    try:
        result = analyze_project_request(request.project_request)

        # Generate possible interpretations for unclear wording.
        result["intent_checks"] = generate_intent_checks(
            request.project_request,
            result["unclear_requirements"]
        )

        return result

    except Exception as error:
        import traceback
        print("========== BRIEFREADY ANALYSIS ERROR ==========")
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Project analysis failed: {type(error).__name__}: {error}"
        )

app.include_router(design_router)
from backend.clarification import router as clarification_router
app.include_router(clarification_router)


# Serve frontend files after registering all API routes.
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")
