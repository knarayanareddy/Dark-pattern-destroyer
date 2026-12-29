# main.py — FastAPI Backend
import hmac
import logging
import os

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from vision_analyzer import router as vision_router
from bypass_planner import CancelJourneyPlanner, CancelRequest
import pattern_db
import uvicorn
from validation import (
    MAX_DESCRIPTION_LENGTH,
    MAX_HTML_CONTEXT_LENGTH,
    is_http_url,
    normalize_severity,
)

logger = logging.getLogger("dpd.api")

app = FastAPI(title="Dark Pattern Destroyer API")

# Restrict browser access to the extension and local development pages by default.
allow_origins = [o.strip() for o in os.getenv("DPD_ALLOWED_ORIGINS", "").split(",") if o.strip()]
allow_origin_regex = os.getenv(
    "DPD_ALLOWED_ORIGIN_REGEX",
    r"^(chrome-extension://.*|moz-extension://.*|http://localhost(:\d+)?|http://127\.0\.0\.1(:\d+)?)$",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_origin_regex=allow_origin_regex,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key"],
    allow_credentials=False,
)

API_TOKEN = os.getenv("DPD_API_TOKEN", "").strip()


@app.middleware("http")
async def require_api_token(request: Request, call_next):
    if API_TOKEN and request.url.path.startswith("/api/") and request.method != "OPTIONS":
        provided = request.headers.get("x-api-key", "")
        if not provided:
            auth = request.headers.get("authorization", "")
            if auth.lower().startswith("bearer "):
                provided = auth[7:].strip()
        if not hmac.compare_digest(provided.encode("utf-8"), API_TOKEN.encode("utf-8")):
            return JSONResponse(status_code=401, content={"detail": "Invalid or missing API key"})
    return await call_next(request)


planner = CancelJourneyPlanner()
pattern_db.init_db()


class PatternReport(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
    pattern_type: str = Field(default="UNKNOWN", min_length=1, max_length=100)
    severity: str = Field(default="MEDIUM", max_length=20)
    description: str = Field(default="", max_length=MAX_DESCRIPTION_LENGTH)
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    html_context: str = Field(default="", max_length=MAX_HTML_CONTEXT_LENGTH)


app.include_router(vision_router, prefix="/api")


@app.post("/api/plan-cancel-journey")
async def plan_cancel(request: CancelRequest):
    if not is_http_url(request.url):
        raise HTTPException(status_code=400, detail="URL must be an http(s) URL")
    try:
        return await planner.generate_plan(request)
    except Exception:
        logger.exception("Cancel journey planning failed")
        raise HTTPException(status_code=500, detail="Cancel journey planning failed")


@app.post("/api/report-pattern")
async def report_pattern(payload: PatternReport):
    if not is_http_url(payload.url):
        raise HTTPException(status_code=400, detail="URL must be an http(s) URL")
    try:
        pattern_db.add_reported_pattern(
            url=payload.url,
            pattern_type=payload.pattern_type.strip().upper()[:100],
            severity=normalize_severity(payload.severity),
            description=payload.description.strip(),
            confidence=payload.confidence,
            html_context=payload.html_context,
        )
        return {"status": "success", "message": "Pattern recorded in SQLite database"}
    except Exception:
        logger.exception("Failed to store reported pattern")
        raise HTTPException(status_code=500, detail="Failed to store report")


@app.get("/api/reported-patterns")
async def get_reported_patterns():
    try:
        return pattern_db.get_reported_patterns()
    except Exception:
        logger.exception("Failed to read reported patterns")
        raise HTTPException(status_code=500, detail="Failed to read reports")


@app.get("/")
async def root():
    return {"status": "online", "message": "Dark Pattern Destroyer API is active"}


if __name__ == "__main__":
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
