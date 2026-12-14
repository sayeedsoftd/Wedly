from datetime import datetime, timezone
import html
from typing import Any, Dict, Optional
from urllib.parse import urlparse

from fastapi import Request
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.models.models import Invitation, Template

settings = get_settings()


def resolve_public_base_url(request: Optional[Request] = None) -> str:
    configured = (settings.FRONTEND_URL or "").strip().rstrip("/")
    if request is not None:
        forwarded_host = request.headers.get("x-forwarded-host")
        forwarded_proto = request.headers.get("x-forwarded-proto") or request.url.scheme
        host = forwarded_host or request.headers.get("host")
        if host and ("localhost" not in host or not configured):
            return f"{forwarded_proto}://{host}".rstrip("/")
    return configured or "http://localhost:5173"


def resolve_api_base_url(request: Optional[Request] = None) -> str:
    if request is not None:
        forwarded_host = request.headers.get("x-forwarded-host")
        forwarded_proto = request.headers.get("x-forwarded-proto") or request.url.scheme
        host = forwarded_host or request.headers.get("host")
        if host:
            return f"{forwarded_proto}://{host}".rstrip("/")
    return resolve_public_base_url(request)


def build_invitation_seo_metadata(inv: Invitation, request: Optional[Request] = None, is_preview: bool = False) -> Dict[str, Any]:
    public_base = resolve_public_base_url(request)
    api_base = resolve_api_base_url(request)
    public_url = f"{public_base}/invite/{inv.slug}"

    couple_names = f"{inv.groom_name} & {inv.bride_name}".strip()
    title = f"{couple_names} — {inv.wedding_title or 'Wedding Invitation'} | WEDLY"

    first_event = inv.events[0] if inv.events else None
    venue_name = (first_event.venue_name if first_event else "") or (inv.design_json or {}).get("primaryVenueName", "")
    venue_address = (first_event.venue_address if first_event else "") or (inv.design_json or {}).get("primaryVenueAddress", "")
    date_part = inv.wedding_date.strftime("%B %d, %Y") if inv.wedding_date else ""

    raw_desc = (inv.couple_intro or inv.custom_message or f"You are cordially invited to celebrate the wedding of {couple_names}.").strip()
    details = " · ".join(part for part in [date_part, venue_name] if part)
    description = f"{raw_desc[:140]}{'...' if len(raw_desc) > 140 else ''}"
    if details and len(description) < 155:
        description = f"{description} ({details})"[:200]

    image_url = ""
    if inv.thumbnail_url and inv.thumbnail_url.startswith(("http://", "https://")):
        image_url = inv.thumbnail_url
    elif inv.photos:
        for ph in inv.photos:
            if ph.image_url and ph.image_url.startswith(("http://", "https://")):
                image_url = ph.image_url
                break
    if not image_url:
        image_url = f"{public_base}/api/public/invitations/{inv.slug}/cover-image.svg"

    robots = "index, follow" if (inv.status == "published" and not is_preview) else "noindex, nofollow"

    return {
        "slug": inv.slug,
        "status": inv.status,
        "couple_names": couple_names,
        "title": title,
        "wedding_title": inv.wedding_title or "Wedding Invitation",
        "description": description,
        "wedding_date": inv.wedding_date.isoformat() if inv.wedding_date else None,
        "venue_name": venue_name,
        "venue_address": venue_address,
        "image_url": image_url,
        "api_cover_url": f"{api_base}/api/public/invitations/{inv.slug}/cover-image.svg",
        "public_url": public_url,
        "canonical_url": public_url,
        "robots": robots,
        "og": {
            "title": title,
            "description": description,
            "image": image_url,
            "url": public_url,
            "type": "website",
            "site_name": "WEDLY",
        },
        "twitter": {
            "card": "summary_large_image",
            "title": title,
            "description": description,
            "image": image_url,
        },
    }


def render_invitation_og_svg(inv: Invitation) -> str:
    theme = inv.theme_config_json or {}
    bg = html.escape(str(theme.get("backgroundColor") or "#FFF9F1"))
    primary = html.escape(str(theme.get("primaryColor") or "#782B3A"))
    secondary = html.escape(str(theme.get("secondaryColor") or "#C6A15B"))
    ink = html.escape(str(theme.get("textColor") or "#352A29"))
    muted = html.escape(str(theme.get("mutedColor") or "#6E5B58"))

    groom = html.escape(inv.groom_name or "Groom")
    bride = html.escape(inv.bride_name or "Bride")
    wedding_title = html.escape(inv.wedding_title or "The Wedding Celebration")
    date_label = html.escape(inv.wedding_date.strftime("%B %d, %Y") if inv.wedding_date else "Save the Date")
    venue_label = html.escape(
        (inv.events[0].venue_name if inv.events and inv.events[0].venue_name else "")
        or "Together With Our Families"
    )

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="{bg}"/>
  <rect x="34" y="34" width="1132" height="562" rx="28" fill="none" stroke="{secondary}" stroke-width="3"/>
  <rect x="48" y="48" width="1104" height="534" rx="22" fill="none" stroke="{primary}" stroke-opacity="0.35" stroke-width="1.5"/>
  <text x="600" y="138" text-anchor="middle" font-family="Georgia, serif" font-size="22" letter-spacing="7" fill="{secondary}">YOU ARE CORDIALLY INVITED</text>
  <line x1="430" y1="168" x2="770" y2="168" stroke="{secondary}" stroke-opacity="0.6" stroke-width="1.5"/>
  <text x="600" y="275" text-anchor="middle" font-family="Georgia, serif" font-size="68" font-weight="bold" fill="{primary}">{groom} &amp; {bride}</text>
  <text x="600" y="342" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="{ink}">{wedding_title}</text>
  <text x="600" y="410" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="{muted}">{date_label}</text>
  <text x="600" y="458" text-anchor="middle" font-family="Arial, sans-serif" font-size="21" fill="{muted}">{venue_label}</text>
  <rect x="485" y="505" width="230" height="44" rx="22" fill="{primary}"/>
  <text x="600" y="534" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="bold" letter-spacing="2" fill="#FFF9F1">WEDLY INVITATION</text>
</svg>'''


def render_invitation_og_html(meta: Dict[str, Any]) -> str:
    title = html.escape(meta["title"])
    desc = html.escape(meta["description"])
    image = html.escape(meta["image_url"])
    url = html.escape(meta["public_url"])
    canonical = html.escape(meta["canonical_url"])
    robots = html.escape(meta["robots"])

    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{title}</title>
    <meta name="description" content="{desc}" />
    <meta name="robots" content="{robots}" />
    <link rel="canonical" href="{canonical}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="WEDLY" />
    <meta property="og:title" content="{title}" />
    <meta property="og:description" content="{desc}" />
    <meta property="og:image" content="{image}" />
    <meta property="og:url" content="{url}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="{title}" />
    <meta name="twitter:description" content="{desc}" />
    <meta name="twitter:image" content="{image}" />
  </head>
  <body style="font-family: Georgia, serif; background:#FFF9F1; color:#352A29; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:24px; text-align:center;">
    <main style="max-width:520px; border:1px solid #C6A15B; border-radius:24px; background:#FFFDF9; padding:36px;">
      <p style="font-size:12px; letter-spacing:0.2em; text-transform:uppercase; color:#C6A15B; margin:0 0 12px;">WEDLY Digital Wedding Invitation</p>
      <h1 style="margin:0 0 12px; color:#782B3A;">{title}</h1>
      <p style="line-height:1.6; color:#6E5B58; margin:0 0 20px;">{desc}</p>
      <a href="{url}" style="display:inline-block; padding:12px 26px; border-radius:999px; background:#782B3A; color:#FFF9F1; text-decoration:none; font-family:sans-serif; font-size:14px;">View Wedding Invitation</a>
    </main>
  </body>
</html>"""


def sanitize_referrer(raw_referrer: Optional[str]) -> str:
    if not raw_referrer:
        return "Direct"
    cleaned = raw_referrer.strip()
    if not cleaned:
        return "Direct"
    try:
        parsed = urlparse(cleaned)
        if parsed.netloc:
            return parsed.netloc[:255]
    except ValueError:
        pass
    return cleaned[:120]


def detect_device_category(user_agent: str, explicit_category: Optional[str] = None) -> str:
    if explicit_category in {"mobile", "tablet", "desktop", "bot"}:
        return explicit_category
    ua = (user_agent or "").lower()
    if any(token in ua for token in ("ipad", "tablet", "playbook", "silk")):
        return "tablet"
    if any(token in ua for token in ("mobi", "android", "iphone", "ipod")):
        return "mobile"
    return "desktop"


def is_crawler_or_bot(user_agent: str) -> bool:
    ua = (user_agent or "").lower()
    if not ua:
        return False
    bot_signatures = (
        "bot",
        "crawler",
        "spider",
        "slurp",
        "facebookexternalhit",
        "whatsapp",
        "telegrambot",
        "twitterbot",
        "linkedinbot",
        "slackbot",
        "discordbot",
        "pinterest",
        "headlesschrome",
        "python-requests",
        "curl/",
    )
    return any(sig in ua for sig in bot_signatures)


def build_robots_txt(request: Optional[Request] = None) -> str:
    base = resolve_public_base_url(request)
    return (
        "User-agent: *\n"
        "Allow: /\n"
        "Allow: /templates\n"
        "Allow: /invite/\n"
        "Disallow: /dashboard\n"
        "Disallow: /editor\n"
        "Disallow: /admin\n"
        "Disallow: /login\n"
        "Disallow: /register\n"
        "Disallow: /api/\n\n"
        f"Sitemap: {base}/sitemap.xml\n"
    )


def build_sitemap_xml(db: Session, request: Optional[Request] = None) -> str:
    base = resolve_public_base_url(request)
    urls = [
        {"loc": f"{base}/", "priority": "1.0"},
        {"loc": f"{base}/templates", "priority": "0.9"},
    ]

    templates = (
        db.query(Template)
        .filter(Template.is_published == True, Template.is_archived == False)  # noqa: E712
        .all()
    )
    for tpl in templates:
        urls.append({"loc": f"{base}/templates/{html.escape(tpl.slug)}", "priority": "0.7"})

    published_invites = (
        db.query(Invitation)
        .options(joinedload(Invitation.events))
        .filter(Invitation.status == "published")
        .all()
    )
    for inv in published_invites:
        lastmod = (inv.updated_at or datetime.now(timezone.utc)).date().isoformat()
        urls.append(
            {
                "loc": f"{base}/invite/{html.escape(inv.slug)}",
                "lastmod": lastmod,
                "priority": "0.8",
            }
        )

    entries = []
    for u in urls:
        lastmod_xml = f"<lastmod>{u['lastmod']}</lastmod>" if u.get("lastmod") else ""
        entries.append(f"  <url><loc>{u['loc']}</loc>{lastmod_xml}<priority>{u['priority']}</priority></url>")

    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>"
    )
