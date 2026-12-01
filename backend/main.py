from datetime import datetime
import os
import uuid
from pathlib import Path
from urllib.parse import urlparse
import io
import json

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import text

from database import engine, get_db
from models import Complaint, HelpRequest
from schemas import (
    ComplaintCreate,
    ComplaintResponse,
    ComplaintStatusUpdate,
    HelpRequestCreate,
    HelpRequestResponse,
    HelpRequestStatusUpdate,
    AnnouncementCreate,
    AnnouncementUpdate,
    AnnouncementResponse,
)
BACKEND_URL = os.getenv(
    "BACKEND_URL",
    "http://127.0.0.1:8000"
).rstrip("/")
app = FastAPI(title="CivicConnect API")

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def ensure_schema():
    # Create compatibility tables first, then add missing columns to existing tables.
    create_help_request = """
        CREATE TABLE IF NOT EXISTS help_request (
            help_id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            name VARCHAR NOT NULL,
            email VARCHAR NOT NULL,
            category VARCHAR NOT NULL,
            subject VARCHAR NOT NULL,
            message TEXT NOT NULL,
            date_created TIMESTAMP NOT NULL,
            status VARCHAR NOT NULL DEFAULT 'Pending',
            admin_reply TEXT
        )
    """
    create_announcement = """
        CREATE TABLE IF NOT EXISTS announcement (
            announcement_id SERIAL PRIMARY KEY,
            authority_id INTEGER NULL,
            title VARCHAR NOT NULL,
            description TEXT NOT NULL,
            date TIMESTAMP NOT NULL,
            area VARCHAR NULL,
            status VARCHAR DEFAULT 'Published',
            firebase_uid VARCHAR NULL
        )
    """
    migrations = [
        "ALTER TABLE complaint ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION",
        "ALTER TABLE complaint ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION",
        "ALTER TABLE complaint ADD COLUMN IF NOT EXISTS action_taken TEXT",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS firebase_uid VARCHAR",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR NOT NULL DEFAULT 'citizen'",
        "ALTER TABLE announcement ADD COLUMN IF NOT EXISTS firebase_uid VARCHAR",
    ]

    with engine.begin() as connection:
        connection.execute(text(create_help_request))
        connection.execute(text(create_announcement))
        for statement in migrations:
            connection.execute(text(statement))
        connection.execute(text("ALTER TABLE announcement ALTER COLUMN authority_id DROP NOT NULL"))


try:
    ensure_schema()
except Exception as exc:
    print("Schema compatibility check failed:", exc)


@app.get("/")
def home():
    return {"message": "CivicConnect Backend is running"}


@app.get("/test-db")
def test_database():
    with engine.connect() as connection:
        result = connection.execute(text("SELECT 1"))
    return {"message": "PostgreSQL connected successfully", "result": result.scalar()}


# ------------------------------------------------------------
# AUTHENTICATED USER -> POSTGRESQL USER
# ------------------------------------------------------------

@app.post("/users/sync")
def sync_user(payload: dict, db: Session = Depends(get_db)):
    firebase_uid = str(payload.get("firebase_uid", "")).strip()
    email = str(payload.get("email", "")).strip()
    name = str(payload.get("name", "")).strip()
    phone = str(payload.get("phone", "")).strip() or None
    requested_role_value = payload.get("role")
    requested_role = str(requested_role_value or "").strip().lower()
    requested_role = requested_role if requested_role in {"citizen", "municipal", "admin"} else ""

    if not firebase_uid or not email:
        raise HTTPException(status_code=400, detail="Firebase UID and email are required")

    row = db.execute(
        text("SELECT user_id FROM users WHERE firebase_uid = :uid LIMIT 1"),
        {"uid": firebase_uid},
    ).first()

    if not row:
        row = db.execute(
            text("SELECT user_id FROM users WHERE email = :email LIMIT 1"),
            {"email": email},
        ).first()

    if row:
        user_id = row[0]
        db.execute(
            text("""
                UPDATE users
                SET firebase_uid = :uid,
                    name = :name,
                    phone = COALESCE(:phone, phone),
                    role = COALESCE(NULLIF(:role, ''), role)
                WHERE user_id = :user_id
            """),
            {"uid": firebase_uid, "name": name, "phone": phone, "role": requested_role, "user_id": user_id},
        )
    else:
        result = db.execute(
            text("""
                INSERT INTO users
                    (name, email, phone, username, password, address, area, language, firebase_uid, role)
                VALUES
                    (:name, :email, :phone, :username, :password, :address, :area, :language, :uid, :role)
                RETURNING user_id
            """),
            {
                "name": name,
                "email": email,
                "phone": phone,
                "username": email,
                "password": "firebase-auth",
                "address": "",
                "area": "",
                "language": "english",
                "uid": firebase_uid,
                "role": requested_role or "citizen",
            },
        )
        user_id = result.scalar_one()

    db.commit()
    saved_role_row = db.execute(
        text("SELECT role FROM users WHERE user_id = :user_id LIMIT 1"),
        {"user_id": user_id},
    ).first()
    saved_role = saved_role_row[0] if saved_role_row and saved_role_row[0] else (requested_role or "citizen")
    return {"user_id": user_id, "role": saved_role}


# ------------------------------------------------------------
# IMAGE UPLOAD / VALIDATION
# ------------------------------------------------------------

# ------------------------------------------------------------
# SERVER-SIDE CIVIC PHOTO VALIDATION
# ------------------------------------------------------------

MAX_IMAGE_BYTES = 10 * 1024 * 1024

# Accept the canonical values used by the backend as well as common labels
# that may be sent by the CivicConnect frontend.
CATEGORY_ALIASES = {
    "garbage": "garbage",
    "waste": "garbage",
    "garbage waste": "garbage",
    "garbage and waste": "garbage",
    "waste management": "garbage",
    "litter": "garbage",
    "pothole": "pothole",
    "road damage": "pothole",
    "damaged road": "pothole",
    "streetlight": "streetlight",
    "street light": "streetlight",
    "street lights": "streetlight",
    "water": "water",
    "water leakage": "water",
    "water leak": "water",
    "drainage": "drainage",
    "drain": "drainage",
    "sewage": "drainage",
    "other": "other",
}

VALID_CATEGORIES = {"garbage", "pothole", "streetlight", "water", "drainage", "other"}


def normalize_civic_category(category: str) -> str:
    """Map frontend category labels to the backend's canonical categories."""
    value = str(category or "").strip().lower()
    value = value.replace("&", " and ").replace("_", " ").replace("-", " ")
    value = " ".join(value.split())
    return CATEGORY_ALIASES.get(value, value)


def classify_civic_photo(raw: bytes, category: str) -> dict:
    """Validate an uploaded image and analyze it with Gemini vision.

    The Gemini API is called by the backend. The API key must never be exposed
    in the frontend. This is an AI screening aid, not a guarantee of accuracy.
    """
    if not raw:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")

    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Images must be 10 MB or smaller.")

    category_key = normalize_civic_category(category)
    if category_key not in VALID_CATEGORIES:
        raise HTTPException(
            status_code=400,
            detail=(
                "Select a valid civic complaint category. Supported categories: "
                "garbage, pothole, streetlight, water, drainage, other."
            ),
        )

    # Verify the image bytes and determine their actual MIME type.
    try:
        from PIL import Image

        image = Image.open(io.BytesIO(raw))
        image_format = (image.format or "").upper()
        image.verify()

        mime_type_by_format = {
            "JPEG": "image/jpeg",
            "PNG": "image/png",
            "WEBP": "image/webp",
        }
        mime_type = mime_type_by_format.get(image_format)
        if mime_type is None:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, JPEG and WEBP images are supported for AI analysis.",
            )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="The file is not a readable image. Please select a valid photo.",
        )

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured on the backend.",
        )

    model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    prompt = f"""
You are the image-screening assistant for CivicConnect, a civic complaint app.
Analyze the attached photograph and determine whether it visibly shows a
civic issue matching the citizen-selected category: {category_key}.

Allowed detected_category values: garbage, pothole, streetlight, water,
drainage, other, none.

Return one JSON object with exactly these fields:
{{
  "is_civic_issue": true,
  "detected_category": "garbage",
  "description": "A concise factual description of what is visible.",
  "evidence": [
    "A specific visible observation from the photograph.",
    "Another specific visible observation, if present."
  ]
}}

Rules:
- Only report objects and conditions that are visibly supported by the photo.
- Do not infer the location, owner, cause, duration, or legality of the scene.
- Do not call a site illegal based only on its appearance.
- If no civic issue is clearly visible, set is_civic_issue to false,
  detected_category to "none", and evidence to an empty array.
- Use "other" only when a civic issue is visible but does not fit the
  specific categories above.
- Do not approve a photo if its detected category does not match the
  citizen-selected category.
- Keep the description concise and evidence factual.
"""

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_bytes(data=raw, mime_type=mime_type),
                prompt,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.1,
            ),
        )

        response_text = response.text
        if not response_text:
            raise ValueError("Gemini returned an empty response.")

        analysis = json.loads(response_text)
        if not isinstance(analysis, dict):
            raise ValueError("Gemini response was not a JSON object.")

        detected_category = normalize_civic_category(
            analysis.get("detected_category", "none")
        )
        description = str(analysis.get("description", "")).strip()
        evidence_value = analysis.get("evidence", [])
        if not isinstance(evidence_value, list):
            evidence_value = []
        evidence = [str(item).strip() for item in evidence_value if str(item).strip()]
        is_civic_issue = analysis.get("is_civic_issue") is True

        valid = (
            is_civic_issue
            and detected_category in VALID_CATEGORIES
            and detected_category == category_key
            and bool(description)
            and bool(evidence)
        )

        if valid:
            detail = description
        elif is_civic_issue and detected_category != category_key:
            detail = (
                f"The image appears to show {detected_category}, but the selected "
                f"category is {category_key}. Please select the matching category "
                "or upload a relevant photo."
            )
        else:
            detail = (
                f"This image does not clearly show a {category_key} issue. "
                "Please upload a relevant photo."
            )

        return {
            "valid": bool(valid),
            "category": category_key,
            "detected_category": detected_category,
            "score": None,
            "detail": detail,
            "description": description,
            "evidence": evidence,
        }

    except HTTPException:
        raise
    except Exception as exc:
        # Keep the detailed error in server logs; do not expose API credentials.
        print("Gemini image validation error:", repr(exc))
        raise HTTPException(
            status_code=503,
            detail=(
                "Gemini image analysis is unavailable. Check the backend API key, "
                "configured model name, API quota and server logs."
            ),
        )

@app.post("/validate-photo")
async def validate_photo(
    category: str = Form(...),
    file: UploadFile = File(...),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload a photo file.")
    raw = await file.read(MAX_IMAGE_BYTES + 1)
    result = classify_civic_photo(raw, category)
    return result


@app.post("/upload-image")
async def upload_image(
    category: str = Form(...),
    file: UploadFile = File(...),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload a photo file.")

    extension = os.path.splitext(file.filename or "")[1].lower()
    if extension not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Only JPG, JPEG, PNG and WEBP images are allowed.")

    raw = await file.read(MAX_IMAGE_BYTES + 1)
    result = classify_civic_photo(raw, category)
    if not result["valid"]:
        raise HTTPException(status_code=400, detail=result["detail"])

    unique_filename = f"{uuid.uuid4()}{extension}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    with open(file_path, "wb") as buffer:
        buffer.write(raw)

    return {
        "message": "Image uploaded and validated successfully",
        "filename": unique_filename,
        "url": f"{BACKEND_URL}/uploads/{unique_filename}",
        "validation": result,
    }


# ------------------------------------------------------------
# COMPLAINTS — SINGLE SOURCE OF TRUTH: POSTGRESQL
# ------------------------------------------------------------

@app.post("/complaints", response_model=ComplaintResponse)
def create_complaint(complaint: ComplaintCreate, db: Session = Depends(get_db)):
    user = db.execute(
        text("SELECT user_id FROM users WHERE user_id = :user_id LIMIT 1"),
        {"user_id": complaint.user_id},
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="CivicConnect user was not found in PostgreSQL.")

    if not complaint.complaint_type.strip() or not complaint.description.strip() or not complaint.location.strip():
        raise HTTPException(status_code=400, detail="Complaint type, description and location are required.")

    # Do not accept arbitrary photo URLs or complaints without an uploaded photo.
    if not complaint.photo:
        raise HTTPException(status_code=400, detail="A validated civic-issue photo is required.")
    parsed_photo = urlparse(complaint.photo)
    photo_path = parsed_photo.path
    if not photo_path.startswith("/uploads/"):
        raise HTTPException(status_code=400, detail="Please upload and validate the photo through CivicConnect first.")
    photo_name = os.path.basename(photo_path)
    safe_photo_path = os.path.realpath(os.path.join(UPLOAD_DIR, photo_name))
    safe_upload_dir = os.path.realpath(UPLOAD_DIR)
    if os.path.commonpath([safe_photo_path, safe_upload_dir]) != safe_upload_dir or not os.path.isfile(safe_photo_path):
        raise HTTPException(status_code=400, detail="The validated photo could not be found. Please upload it again.")
    with open(safe_photo_path, "rb") as photo_file:
        photo_validation = classify_civic_photo(photo_file.read(MAX_IMAGE_BYTES + 1), complaint.complaint_type)
    if not photo_validation["valid"]:
        raise HTTPException(status_code=400, detail=photo_validation["detail"])

    new_complaint = Complaint(
        user_id=complaint.user_id,
        complaint_type=complaint.complaint_type.strip(),
        description=complaint.description.strip(),
        photo=complaint.photo,
        area=complaint.area.strip(),
        location=complaint.location.strip(),
        latitude=complaint.latitude,
        longitude=complaint.longitude,
        date_raised=datetime.now(),
        status="Pending",
        action_taken=None,
        resolution_date=None,
    )

    db.add(new_complaint)
    db.commit()
    db.refresh(new_complaint)
    return new_complaint


@app.get("/municipal/complaints", response_model=list[ComplaintResponse])
def get_municipal_complaints(firebase_uid: str, db: Session = Depends(get_db)):
    authority = db.execute(
        text("SELECT user_id FROM users WHERE firebase_uid = :uid AND role = 'municipal' LIMIT 1"),
        {"uid": firebase_uid},
    ).first()
    if not authority:
        raise HTTPException(status_code=403, detail="Municipal authority access is required.")
    return db.query(Complaint).order_by(Complaint.date_raised.desc()).all()


@app.get("/complaints", response_model=list[ComplaintResponse])
def get_complaints(db: Session = Depends(get_db)):
    return db.query(Complaint).order_by(Complaint.date_raised.desc()).all()


# Backward-compatible URL used by previous CivicConnect frontend versions.
@app.get("/complaints/municipal", response_model=list[ComplaintResponse])
def get_municipal_complaints_compat(db: Session = Depends(get_db)):
    return db.query(Complaint).order_by(Complaint.date_raised.desc()).all()


@app.get("/complaints/user/{user_id}", response_model=list[ComplaintResponse])
def get_user_complaints(user_id: int, db: Session = Depends(get_db)):
    return (
        db.query(Complaint)
        .filter(Complaint.user_id == user_id)
        .order_by(Complaint.date_raised.desc())
        .all()
    )


@app.get("/complaints/nearby")
def get_nearby_complaints(latitude: float, longitude: float, radius_km: float = 2.0, db: Session = Depends(get_db)):
    # Uses PostgreSQL-stored coordinates. Complaints without coordinates are excluded.
    rows = db.execute(text("""
        SELECT complaint_id, user_id, complaint_type, description, photo, area, location,
               latitude, longitude, date_raised, status, action_taken, resolution_date
        FROM complaint
        WHERE latitude IS NOT NULL AND longitude IS NOT NULL
    """)).mappings().all()

    # Small Haversine calculation in Python; no fake locations are introduced.
    from math import radians, sin, cos, sqrt, atan2
    result = []
    for row in rows:
        dlat = radians(float(row["latitude"]) - latitude)
        dlon = radians(float(row["longitude"]) - longitude)
        a = sin(dlat / 2) ** 2 + cos(radians(latitude)) * cos(radians(float(row["latitude"]))) * sin(dlon / 2) ** 2
        distance = 6371 * 2 * atan2(sqrt(a), sqrt(1 - a))
        if distance <= radius_km:
            result.append({**dict(row), "distance_km": round(distance, 3)})
    return result


@app.patch("/complaints/{complaint_id}", response_model=ComplaintResponse)
def update_complaint_status(
    complaint_id: int,
    status_data: ComplaintStatusUpdate,
    db: Session = Depends(get_db),
):
    allowed = {"Submitted", "Pending", "In Progress", "Completed"}
    if status_data.status not in allowed:
        raise HTTPException(status_code=400, detail="Invalid complaint status.")

    complaint = db.query(Complaint).filter(Complaint.complaint_id == complaint_id).first()
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    complaint.status = status_data.status
    if status_data.action_taken is not None:
        complaint.action_taken = status_data.action_taken.strip() or None

    if status_data.status == "Completed":
        complaint.resolution_date = complaint.resolution_date or datetime.now()
    else:
        complaint.resolution_date = None

    db.commit()
    db.refresh(complaint)
    return complaint


# ------------------------------------------------------------
# MUNICIPAL UPDATES — POSTGRESQL <-> CITIZEN
# ------------------------------------------------------------

@app.get("/announcements", response_model=list[AnnouncementResponse])
def get_announcements(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT announcement_id, authority_id, title, description, date, area, status
        FROM announcement
        WHERE COALESCE(status, 'Published') <> 'Deleted'
        ORDER BY date DESC, announcement_id DESC
    """)).mappings().all()
    return [dict(row) for row in rows]


@app.post("/announcements", response_model=AnnouncementResponse)
def create_announcement(payload: AnnouncementCreate, db: Session = Depends(get_db)):
    if not payload.title.strip() or not payload.description.strip():
        raise HTTPException(status_code=400, detail="Update title and description are required.")

    authority_id = None
    if payload.firebase_uid:
        row = db.execute(
            text("SELECT user_id FROM users WHERE firebase_uid = :uid AND role = 'municipal' LIMIT 1"),
            {"uid": payload.firebase_uid},
        ).first()
        if row:
            authority_id = row[0]

    result = db.execute(text("""
        INSERT INTO announcement (authority_id, title, description, date, area, status, firebase_uid)
        VALUES (:authority_id, :title, :description, :date, :area, 'Published', :firebase_uid)
        RETURNING announcement_id, authority_id, title, description, date, area, status
    """), {
        "authority_id": authority_id,
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "date": datetime.now(),
        "area": payload.area.strip() if payload.area and payload.area.strip() else None,
        "firebase_uid": payload.firebase_uid,
    })
    row = result.mappings().one()
    db.commit()
    return dict(row)


@app.patch("/announcements/{announcement_id}", response_model=AnnouncementResponse)
def update_announcement(announcement_id: int, payload: AnnouncementUpdate, db: Session = Depends(get_db)):
    if not payload.title.strip() or not payload.description.strip():
        raise HTTPException(status_code=400, detail="Update title and description are required.")

    result = db.execute(text("""
        UPDATE announcement
        SET title = :title,
            description = :description,
            area = :area,
            date = :date
        WHERE announcement_id = :id
          AND COALESCE(status, 'Published') <> 'Deleted'
        RETURNING announcement_id, authority_id, title, description, date, area, status
    """), {
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "area": payload.area.strip() if payload.area and payload.area.strip() else None,
        "date": datetime.now(),
        "id": announcement_id,
    })
    row = result.mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.commit()
    return dict(row)


@app.delete("/announcements/{announcement_id}")
def delete_announcement(announcement_id: int, db: Session = Depends(get_db)):
    result = db.execute(
        text("DELETE FROM announcement WHERE announcement_id = :id RETURNING announcement_id"),
        {"id": announcement_id},
    ).first()
    if not result:
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.commit()
    return {"message": "Announcement deleted", "announcement_id": announcement_id}


# ------------------------------------------------------------
# HELP CENTER
# ------------------------------------------------------------

@app.post("/help-requests", response_model=HelpRequestResponse)
def create_help_request(request: HelpRequestCreate, db: Session = Depends(get_db)):
    help_request = HelpRequest(
        user_id=request.user_id,
        name=request.name,
        email=request.email,
        category=request.category,
        subject=request.subject,
        message=request.message,
        date_created=datetime.now(),
        status="Pending",
        admin_reply=None,
    )
    db.add(help_request)
    db.commit()
    db.refresh(help_request)
    return help_request


@app.get("/help-requests/user/{user_id}", response_model=list[HelpRequestResponse])
def get_user_help_requests(user_id: int, db: Session = Depends(get_db)):
    return (
        db.query(HelpRequest)
        .filter(HelpRequest.user_id == user_id)
        .order_by(HelpRequest.date_created.desc())
        .all()
    )


@app.get("/help-requests", response_model=list[HelpRequestResponse])
def get_all_help_requests(db: Session = Depends(get_db)):
    return db.query(HelpRequest).order_by(HelpRequest.date_created.desc()).all()


@app.patch("/help-requests/{help_id}", response_model=HelpRequestResponse)
def update_help_request(help_id: int, request: HelpRequestStatusUpdate, db: Session = Depends(get_db)):
    help_request = db.query(HelpRequest).filter(HelpRequest.help_id == help_id).first()
    if help_request is None:
        raise HTTPException(status_code=404, detail="Help request not found")
    help_request.status = request.status
    if request.admin_reply is not None:
        help_request.admin_reply = request.admin_reply
    db.commit()
    db.refresh(help_request)
    return help_request
