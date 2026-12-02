#!/usr/bin/env python3
"""
End-to-End Functional, Security, RBAC, Spark Analytics & UI Verification Suite
for CivicPulse against live PostgreSQL + Scala http4s (:8080) + Apache Spark (:8090) + Next.js (:3000).
"""

import json
import os
import struct
import time
import urllib.error
import urllib.request
import uuid
import zlib

API_BASE = "http://localhost:8080"
SPARK_BASE = "http://localhost:8090"
WEB_BASE = "http://localhost:3000"


def make_minimal_png() -> bytes:
    """Create a valid 2x2 RGB PNG binary for genuine magic-byte upload tests."""
    def chunk(ctype: bytes, data: bytes) -> bytes:
        c = ctype + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", 2, 2, 8, 2, 0, 0, 0)
    raw_scanlines = b"\x00\x41\x69\xa1\x41\x69\xa1\x00\xc6\xdf\xff\xc6\xdf\xff"
    idat = zlib.compress(raw_scanlines)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def http_req(url: str, method: str = "GET", body: dict | bytes | None = None, headers: dict | None = None):
    hdrs = dict(headers or {})
    data = None
    if isinstance(body, dict):
        data = json.dumps(body).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    elif isinstance(body, bytes):
        data = body

    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read()
            return resp.status, dict(resp.headers), raw
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


def multipart_upload(url: str, field_name: str, filename: str, mime: str, content: bytes, token: str):
    boundary = "----CivicPulseBoundary" + uuid.uuid4().hex
    parts = [
        f"--{boundary}\r\n".encode(),
        f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'.encode(),
        f"Content-Type: {mime}\r\n\r\n".encode(),
        content,
        f"\r\n--{boundary}--\r\n".encode(),
    ]
    body = b"".join(parts)
    return http_req(
        url,
        method="POST",
        body=body,
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Authorization": f"Bearer {token}",
        },
    )


def run():
    results = []

    def check(name: str, cond: bool, detail: str = ""):
        status = "PASS" if cond else "FAIL"
        print(f"[{status}] {name}" + (f" — {detail}" if detail else ""))
        results.append((name, cond, detail))
        if not cond:
            raise AssertionError(f"Failed check: {name} ({detail})")

    # 1. Health Checks
    st, hdrs, raw = http_req(f"{API_BASE}/api/health")
    health = json.loads(raw)
    check("Backend API Health", st == 200 and health.get("database") == "connected", str(health))
    check("Security Headers Present", hdrs.get("X-Content-Type-Options") == "nosniff" and hdrs.get("X-Frame-Options") == "DENY")

    st_sp, _, raw_sp = http_req(f"{SPARK_BASE}/health")
    check("Spark Engine Health", st_sp == 200 and "apache-spark-scala" in raw_sp.decode())

    # 2. Citizen Signup
    unique_email = f"e2e.citizen.{uuid.uuid4().hex[:8]}@civicpulse.local"
    st, _, raw = http_req(
        f"{API_BASE}/api/auth/register",
        method="POST",
        body={
            "fullName": "Jordan E2E Citizen",
            "email": unique_email,
            "password": "E2eCitizen!2026",
            "phone": "+91-98100-11440",
            "neighborhood": "Sector 14",
        },
    )
    reg_data = json.loads(raw)
    check("Citizen Signup", st == 201 and reg_data["user"]["role"] == "citizen" and bool(reg_data["token"]), unique_email)
    citizen_token = reg_data["token"]
    citizen_auth = {"Authorization": f"Bearer {citizen_token}"}

    # 3. Authorization & RBAC: Citizen must NOT access admin endpoints
    st_audit, _, _ = http_req(f"{API_BASE}/api/audit-logs", headers=citizen_auth)
    check("RBAC: Citizen blocked from /api/audit-logs", st_audit == 403, f"HTTP {st_audit}")

    # 4. Security: Reject PE executable masquerading as PNG
    fake_exe = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00evil_payload"
    st_exe, _, raw_exe = multipart_upload(f"{API_BASE}/api/uploads", "file", "evil.png", "image/png", fake_exe, citizen_token)
    check("Security: Executable disguised as PNG rejected", st_exe == 400, raw_exe.decode())

    # 5. Security: Reject Path Traversal on upload fetch
    st_trav, _, _ = http_req(f"{API_BASE}/api/uploads/..%2F..%2Fetc%2Fpasswd")
    check("Security: Path traversal rejected", st_trav in (400, 404), f"HTTP {st_trav}")

    # 6. Genuine PNG Upload
    png_bytes = make_minimal_png()
    st_up, _, raw_up = multipart_upload(f"{API_BASE}/api/uploads", "file", "pothole.png", "image/png", png_bytes, citizen_token)
    up_data = json.loads(raw_up)
    check("Genuine PNG Upload accepted", st_up == 201 and bool(up_data.get("uploadToken")), up_data.get("storedFilename", ""))

    # Verify uploaded image is served safely
    st_img, img_hdrs, img_body = http_req(f"{API_BASE}{up_data['url']}")
    check("Uploaded Image retrievable with nosniff", st_img == 200 and img_body == png_bytes and img_hdrs.get("X-Content-Type-Options") == "nosniff")

    # 7. Input Validation & XSS sanitization + Coordinate boundary rejection
    st_bad_coord, _, _ = http_req(
        f"{API_BASE}/api/complaints",
        method="POST",
        headers=citizen_auth,
        body={
            "title": "Out of bounds issue",
            "description": "Coordinate test outside latitude range.",
            "category": "Roads and potholes",
            "addressText": "100 Bad St",
            "latitude": 145.0,
            "longitude": -122.4,
        },
    )
    check("Validation: Invalid latitude rejected", st_bad_coord == 400, f"HTTP {st_bad_coord}")

    # 8. Citizen Reports a Pothole (with XSS tag sanitized)
    st_comp, _, raw_comp = http_req(
        f"{API_BASE}/api/complaints",
        method="POST",
        headers=citizen_auth,
        body={
            "title": "<script>alert(1)</script>Large pothole near Sector 14 Market",
            "description": "Deep asphalt pothole right beside bus stop causing traffic hazards.",
            "category": "Roads and potholes",
            "addressText": "Plot 45, Old Delhi Road, Sector 14, Gurugram",
            "neighborhood": "Sector 14",
            "latitude": 28.4718,
            "longitude": 77.0439,
            "priority": "High",
            "uploadToken": up_data["uploadToken"],
        },
    )
    comp_detail = json.loads(raw_comp)
    c_obj = comp_detail["complaint"]
    complaint_id = c_obj["id"]
    tracking_code = c_obj["trackingCode"]
    check(
        "Citizen Pothole Report saved + XSS sanitized",
        st_comp == 201 and c_obj["status"] == "Pending" and "<script>" not in c_obj["title"] and len(c_obj["imageUrls"]) == 1,
        f"{tracking_code} ({c_obj['title']})",
    )

    # 9. Officer Login + View Complaint + Assign Department + Update Status
    st_off, _, raw_off = http_req(
        f"{API_BASE}/api/auth/login",
        method="POST",
        body={"email": "officer@civicpulse.demo", "password": "OfficerDemo!2026"},
    )
    off_data = json.loads(raw_off)
    check("Officer Login", st_off == 200 and off_data["user"]["role"] == "officer")
    off_auth = {"Authorization": f"Bearer {off_data['token']}"}

    # Officer views complaint
    st_view, _, _ = http_req(f"{API_BASE}/api/complaints/{complaint_id}", headers=off_auth)
    check("Officer views new complaint", st_view == 200)

    # Officer assigns Road Maintenance (dept 1)
    st_assign, _, raw_assign = http_req(
        f"{API_BASE}/api/complaints/{complaint_id}/assign",
        method="PATCH",
        headers=off_auth,
        body={"departmentId": 1, "priority": "High", "notes": "Dispatched Road Maintenance crew."},
    )
    assign_data = json.loads(raw_assign)
    check("Officer assigns Department", st_assign == 200 and assign_data["complaint"]["status"] == "Assigned" and assign_data["complaint"]["departmentName"] == "Road Maintenance")

    # Officer updates status to In Progress -> Resolved
    st_prog, _, _ = http_req(
        f"{API_BASE}/api/complaints/{complaint_id}/status",
        method="PATCH",
        headers=off_auth,
        body={"status": "In Progress", "notes": "Asphalt crew arrived on site."},
    )
    check("Officer updates status to In Progress", st_prog == 200)

    st_res, _, raw_res = http_req(
        f"{API_BASE}/api/complaints/{complaint_id}/status",
        method="PATCH",
        headers=off_auth,
        body={"status": "Resolved", "notes": "Pothole filled and compacted.", "resolutionNotes": "Repaired 1.2m asphalt crater and sealed edges."},
    )
    res_data = json.loads(raw_res)
    check("Officer updates status to Resolved", st_res == 200 and res_data["complaint"]["status"] == "Resolved")

    # 10. Citizen receives notifications & views full history
    st_notif, _, raw_notif = http_req(f"{API_BASE}/api/notifications", headers=citizen_auth)
    notifs = json.loads(raw_notif)
    types = {n["notificationType"] for n in notifs}
    check(
        "Citizen received lifecycle notifications",
        st_notif == 200 and {"complaint_received", "department_assigned", "work_started", "complaint_resolved"}.issubset(types),
        str(sorted(types)),
    )

    # 11. Trigger Apache Spark Batch Pipeline & Verify Analytics + Predictions + Anomalies
    st_spark, _, raw_spark = http_req(f"{API_BASE}/api/analytics/run-spark", method="POST", headers=off_auth)
    check("Apache Spark Batch Pipeline executed via API", st_spark == 200, raw_spark.decode())

    st_ov, _, raw_ov = http_req(f"{API_BASE}/api/analytics/overview")
    ov = json.loads(raw_ov)
    check("Analytics Overview reflects live DB + Spark run", st_ov == 200 and ov["kpis"]["totalComplaints"] >= 486 and ov["kpis"]["sparkLastRunAt"] is not None, f"total={ov['kpis']['totalComplaints']}")

    st_hot, _, raw_hot = http_req(f"{API_BASE}/api/analytics/hotspots")
    hotspots = json.loads(raw_hot)
    sushant_anomaly = [h for h in hotspots if h["region"] == "Sushant Lok Phase 1" and h["isAnomaly"]]
    check("Spark Anomaly Detector flags Sushant Lok Phase 1 spike", st_hot == 200 and len(sushant_anomaly) >= 1, str(sushant_anomaly[0] if sushant_anomaly else "none"))

    st_pred, _, raw_pred = http_req(f"{API_BASE}/api/analytics/predictions")
    preds = json.loads(raw_pred)
    check("Spark MLlib Predictive Forecasts persisted", st_pred == 200 and len(preds) > 0, f"count={len(preds)}")

    # 12. Verify Event Emission Spool File Created for Structured Streaming
    spool_files = [f for f in os.listdir("events/incoming") if f.endswith(".json")]
    check("Event Spool emitted JSON lifecycle events", len(spool_files) >= 3, f"events={len(spool_files)}")

    # 13. Security: Rate limiting on Auth endpoint
    rate_limited = False
    for i in range(20):
        st_rl, _, _ = http_req(f"{API_BASE}/api/auth/login", method="POST", body={"email": "nonexistent@civicpulse.local", "password": "BadPassword1"})
        if st_rl == 429:
            rate_limited = True
            break
    check("Security: Auth rate limiter triggers HTTP 429", rate_limited)

    # 14. Frontend SSR/HTTP Route Checks
    for path, expected in [("/", 200), ("/map", 200), ("/login", 200), ("/register", 200), ("/citizen", 200), ("/admin", 200), ("/icon.svg", 200), ("/definitely-missing-page-404", 404)]:
        st_web, _, raw_web = http_req(f"{WEB_BASE}{path}")
        check(f"Frontend route {path}", st_web == expected, f"HTTP {st_web}")

    print(f"\nALL {len(results)} E2E & SECURITY CHECKS PASSED!")


if __name__ == "__main__":
    run()
