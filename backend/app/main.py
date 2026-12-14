import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import admin, auth, dashboard, guests, invitations, public, templates, uploads, users
from app.core.config import get_settings
from app.core.responses import AppException, app_exception_handler, http_exception_handler
from app.db.seed import seed_initial_data
from app.db.session import Base, SessionLocal, engine, ensure_mysql_database_exists, get_db
from app.models.models import Invitation
from app.services.seo_service import (
    build_invitation_seo_metadata,
    build_robots_txt,
    build_sitemap_xml,
    render_invitation_og_html,
)
from fastapi import Depends, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session, joinedload
import app.models  # noqa: F401

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("wedly.main")
settings = get_settings()


def init_database() -> None:
    if settings.AUTO_CREATE_DB:
        ensure_mysql_database_exists(settings.DATABASE_URL)
        Base.metadata.create_all(bind=engine)
    if settings.AUTO_SEED_DATA:
        db = SessionLocal()
        try:
            seed_initial_data(db)
        except Exception as exc:
            db.rollback()
            logger.warning("Seed skipped (already initialized by concurrent worker): %s", type(exc).__name__)
        finally:
            db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.validate_production_config()
    try:
        init_database()
    except Exception as exc:
        logger.error("Database initialization skipped/failed on startup: %s", exc)
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version="1.0.0",
    description="Premium Digital Wedding Invitation Maker Platform API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_size_middleware(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit():
        size = int(content_length)
        content_type = (request.headers.get("content-type") or "").lower()
        max_allowed = 25 * 1024 * 1024 if "multipart/form-data" in content_type else 2 * 1024 * 1024
        if size > max_allowed:
            return JSONResponse(
                status_code=413,
                content={
                    "success": False,
                    "message": "Request payload exceeds allowed size limit.",
                    "error": {"code": "PAYLOAD_TOO_LARGE", "details": None},
                },
            )

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
    response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin-allow-popups")
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error("Unhandled server error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    headers = {}
    origin = (request.headers.get("origin") or "").rstrip("/")
    if origin and (origin in settings.cors_origins_list or "*" in settings.cors_origins_list):
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
    return JSONResponse(
        status_code=500,
        headers=headers,
        content={
            "success": False,
            "message": "An unexpected server error occurred. Please try again shortly.",
            "error": {"code": "INTERNAL_SERVER_ERROR", "details": None},
        },
    )


app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(HTTPException, http_exception_handler)


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        logger.error("Health check database probe failed: %s", type(exc).__name__)

    payload = {
        "status": "ok" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "database": "connected" if db_ok else "unreachable",
        "storage": "cloudinary" if settings.cloudinary_configured else "unconfigured",
    }
    return JSONResponse(status_code=200 if db_ok else 503, content=payload)


@app.get("/robots.txt", include_in_schema=False)
def seo_robots(request: Request):
    return Response(content=build_robots_txt(request), media_type="text/plain")


@app.get("/sitemap.xml", include_in_schema=False)
def seo_sitemap(request: Request, db: Session = Depends(get_db)):
    return Response(content=build_sitemap_xml(db, request), media_type="application/xml")


@app.get("/invite/{slug}", include_in_schema=False)
def ssr_public_invitation_meta(slug: str, request: Request, db: Session = Depends(get_db)):
    inv = (
        db.query(Invitation)
        .options(joinedload(Invitation.events), joinedload(Invitation.photos))
        .filter(Invitation.slug == slug, Invitation.status == "published")
        .first()
    )
    if not inv:
        not_found_html = """<!doctype html><html><head><meta charset="UTF-8"/><title>Invitation Unavailable | WEDLY</title><meta name="robots" content="noindex, nofollow"/></head><body><p>Invitation unavailable.</p></body></html>"""
        return Response(content=not_found_html, status_code=404, media_type="text/html")
    meta = build_invitation_seo_metadata(inv, request=request, is_preview=False)
    return Response(content=render_invitation_og_html(meta), media_type="text/html")


api_prefix = settings.API_PREFIX.rstrip("/")
app.include_router(auth.router, prefix=api_prefix)
app.include_router(users.router, prefix=api_prefix)
app.include_router(users.profile_router, prefix=api_prefix)
app.include_router(users.favorites_router, prefix=api_prefix)
app.include_router(templates.router, prefix=api_prefix)
app.include_router(invitations.router, prefix=api_prefix)
app.include_router(guests.router, prefix=api_prefix)
app.include_router(public.router, prefix=api_prefix)
app.include_router(uploads.router, prefix=api_prefix)
app.include_router(uploads.assets_router, prefix=api_prefix)
app.include_router(dashboard.router, prefix=api_prefix)
app.include_router(admin.router, prefix=api_prefix)
