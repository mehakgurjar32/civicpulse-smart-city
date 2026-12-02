#!/usr/bin/env python3
"""
Deterministic synthetic DEMO DATA generator for CivicPulse — Entire Gurugram Region.
Covers 24 sectors/corridors across Old Gurugram, DLF Phases 1-5, Golf Course & Sohna Road,
Dwarka Expressway, New Gurugram, Udyog Vihar, and Palam Vihar.
Generates ~960 realistic complaints across 180 days plus two statistical anomalies:
1. Sushant Lok Phase 1 — Water leakage spike (35 in 7d vs ~4/wk baseline)
2. Dwarka Expy (Sec 102-109) — Drainage spike (24 in 7d vs ~2.5/wk baseline)
All synthetic records are marked is_demo_data = TRUE.
"""

import base64
import hashlib
import os
import random
import uuid
from datetime import datetime, timedelta, timezone

SEED = 42
rng = random.Random(SEED)

NS = uuid.UUID("a3f1c8d0-4b2e-4f91-9e3d-2026c1b1c001")


def det_uuid(key: str) -> str:
    return str(uuid.uuid5(NS, key))


def pbkdf2_hash(password: str, salt_seed: str, iterations: int = 210000) -> str:
    salt = hashlib.sha256(salt_seed.encode("utf-8")).digest()[:16]
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations, dklen=32)
    return f"pbkdf2_sha256${iterations}${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def sql_str(val: str | None) -> str:
    if val is None:
        return "NULL"
    return "'" + val.replace("'", "''") + "'"


def main():
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)

    roles = [
        (1, "citizen", "Registered resident who can report and track civic issues"),
        (2, "officer", "Municipal department officer who investigates and resolves complaints"),
        (3, "admin", "Municipal administrator overseeing departments, officers, and citywide analytics"),
    ]

    departments = [
        (1, "ROADS", "Road Maintenance", "Potholes, road resurfacing, footpaths, and speed breaker repairs", "roads.demo@civicpulse.in", 72),
        (2, "SANITATION", "Sanitation", "Door-to-door waste collection, dhalao clearance, and street sweeping", "sanitation.demo@civicpulse.in", 36),
        (3, "WATER", "Water Supply", "Potable water pipeline leaks, main bursts, and low pressure complaints", "water.demo@civicpulse.in", 24),
        (4, "DRAINAGE", "Drainage", "Stormwater drains, clogged nallahs, monsoon waterlogging, and manhole covers", "drainage.demo@civicpulse.in", 48),
        (5, "ELECTRICITY", "Electricity and Streetlights", "Streetlight outages, dark stretches, and feeder pillar faults", "lights.demo@civicpulse.in", 48),
        (6, "INFRA", "Public Infrastructure", "Neighborhood parks, benches, bus queue shelters, and traffic signage", "infra.demo@civicpulse.in", 96),
    ]

    category_to_dept = {
        "Roads and potholes": 1,
        "Garbage and sanitation": 2,
        "Water leakage": 3,
        "Drainage": 4,
        "Streetlights": 5,
        "Public infrastructure": 6,
        "Other": 6,
    }

    locations = [
        (1,  "Sector 14",                    "W-01", "Old Gurugram",        28.4718, 77.0439, "G_28.47_77.04", 64000),
        (2,  "Sector 4",                     "W-02", "Old Gurugram",        28.4715, 77.0076, "G_28.47_77.01", 49500),
        (3,  "Sector 7",                     "W-03", "Old Gurugram",        28.4638, 77.0155, "G_28.46_77.02", 44000),
        (4,  "Sector 15",                    "W-04", "Old Gurugram",        28.4581, 77.0398, "G_28.46_77.04", 46800),
        (5,  "Civil Lines & Sadar Bazaar",   "W-05", "Old Gurugram",        28.4602, 77.0266, "G_28.46_77.03", 71000),
        (6,  "Rajendra Park",                "W-06", "Old Gurugram",        28.4910, 77.0040, "G_28.49_77.00", 52000),
        (7,  "Palam Vihar",                  "W-07", "North-West Gurugram", 28.5103, 77.0322, "G_28.51_77.03", 58700),
        (8,  "Sector 22 & 23",               "W-08", "North Gurugram",      28.5042, 77.0545, "G_28.50_77.05", 51400),
        (9,  "DLF Phase 1",                  "W-09", "East Gurugram",       28.4727, 77.1014, "G_28.47_77.10", 42500),
        (10, "DLF Phase 2",                  "W-10", "East Gurugram",       28.4872, 77.0865, "G_28.49_77.09", 40200),
        (11, "DLF Phase 3 (CyberHub)",       "W-11", "East Gurugram",       28.4945, 77.0912, "G_28.49_77.09", 47600),
        (12, "DLF Phase 4",                  "W-12", "East Gurugram",       28.4655, 77.0842, "G_28.47_77.08", 41800),
        (13, "DLF Phase 5 (Golf Course Rd)", "W-13", "East Gurugram",       28.4422, 77.1008, "G_28.44_77.10", 45300),
        (14, "Sushant Lok Phase 1",          "W-14", "Central-East",        28.4586, 77.0792, "G_28.46_77.08", 53200),
        (15, "Sector 29 (HUDA City Centre)", "W-15", "Central Gurugram",    28.4685, 77.0630, "G_28.47_77.06", 38900),
        (16, "MG Road (Sikanderpur)",        "W-16", "East Gurugram",       28.4806, 77.0897, "G_28.48_77.09", 36200),
        (17, "Udyog Vihar (Phase 1-5)",      "W-17", "North-East",          28.5018, 77.0794, "G_28.50_77.08", 49000),
        (18, "Sector 45 & 46",               "W-18", "South-Central",       28.4425, 77.0665, "G_28.44_77.07", 48200),
        (19, "Sohna Road (Sector 49)",       "W-19", "South Gurugram",      28.4126, 77.0438, "G_28.41_77.04", 58400),
        (20, "Nirvana Country (Sector 50)",  "W-20", "South Gurugram",      28.4165, 77.0642, "G_28.42_77.06", 44700),
        (21, "Golf Course Ext (Sec 56-58)",  "W-21", "South-East",          28.4215, 77.1035, "G_28.42_77.10", 54100),
        (22, "Badshahpur (Sector 66-68)",    "W-22", "South Gurugram",      28.3895, 77.0535, "G_28.39_77.05", 51900),
        (23, "Dwarka Expy (Sec 102-109)",    "W-23", "New Gurugram",        28.4965, 76.9825, "G_28.50_76.98", 61200),
        (24, "New Gurugram (Sec 82-84)",     "W-24", "New Gurugram",        28.3945, 76.9560, "G_28.39_76.96", 55400),
    ]

    demo_users = [
        (det_uuid("user-citizen-1"), "Ananya Sharma", "citizen@civicpulse.demo", "CitizenDemo!2026", "+91-98100-11201", "Sector 14", 1),
        (det_uuid("user-citizen-2"), "Rohan Malhotra", "rohan.malhotra@civicpulse.demo", "CitizenDemo!2026", "+91-98100-11202", "Sushant Lok Phase 1", 1),
        (det_uuid("user-citizen-3"), "Simran Kaur", "simran.kaur@civicpulse.demo", "CitizenDemo!2026", "+91-98100-11203", "Palam Vihar", 1),
        (det_uuid("user-citizen-4"), "Vikramjeet Singh", "vikramjeet.singh@civicpulse.demo", "CitizenDemo!2026", "+91-98100-11204", "Sohna Road (Sector 49)", 1),
        (det_uuid("user-citizen-5"), "Kabir Khanna", "kabir.khanna@civicpulse.demo", "CitizenDemo!2026", "+91-98100-11205", "Dwarka Expy (Sec 102-109)", 1),
        (det_uuid("user-officer-1"), "Neha Verma", "officer@civicpulse.demo", "OfficerDemo!2026", "+91-98100-22101", "Sector 29 (HUDA City Centre)", 2),
        (det_uuid("user-officer-2"), "Arjun Kapoor", "arjun.kapoor@civicpulse.demo", "OfficerDemo!2026", "+91-98100-22102", "Sushant Lok Phase 1", 2),
        (det_uuid("user-officer-3"), "Harpreet Gill", "harpreet.gill@civicpulse.demo", "OfficerDemo!2026", "+91-98100-22103", "DLF Phase 1", 2),
        (det_uuid("user-admin-1"), "Meera Nair", "admin@civicpulse.demo", "AdminDemo!2026", "+91-98100-33001", "Civil Lines & Sadar Bazaar", 3),
    ]

    officers = [
        (det_uuid("officer-1"), det_uuid("user-officer-1"), 1, "MCG-ENG-101", "Senior Field Engineer"),
        (det_uuid("officer-2"), det_uuid("user-officer-2"), 3, "MCG-WTR-102", "Water Supply Lead"),
        (det_uuid("officer-3"), det_uuid("user-officer-3"), 2, "MCG-SAN-103", "Sanitation Supervisor"),
        (det_uuid("officer-4"), det_uuid("user-admin-1"), 6, "MCG-DIR-001", "Municipal Operations Director"),
    ]

    templates = {
        "Roads and potholes": [
            ("Deep pothole near metro feeder stop", "Large asphalt crater causing two-wheelers and autos to swerve dangerously during peak traffic."),
            ("Damaged service lane pavement", "Broken bitumen along the main service road creating traffic bottlenecks and suspension hazards."),
            ("Sunken utility trench across carriageway", "Road patch dug for cable laying has caved in 4 inches below grade near the chowk."),
            ("Broken footpath slab near sector market", "Cracked interlocking tiles obstructing pedestrian movement and wheelchair access."),
        ],
        "Garbage and sanitation": [
            ("Overflowing secondary waste collection point", "Waste bins at the sector corner have remained uncleared for two days, causing foul odor."),
            ("Construction malba dumped on roadside", "Unclaimed debris and rubble narrowing the internal sector lane near the park gate."),
            ("Missed morning waste collection van", "Residential block lane did not receive scheduled door-to-door waste pickup today."),
            ("Litter buildup around commercial plaza", "Plastic packaging and food waste accumulating along perimeter drains near market complex."),
        ],
        "Water leakage": [
            ("Pressurized drinking water main leakage", "Continuous stream of clean water gushing out from an underground joint beside the sector gate."),
            ("Leaking municipal booster valve chamber", "Water pooling across the walkway from a cracked supply valve pit, dropping pressure in nearby blocks."),
            ("Burst distribution pipe near curb", "Visible water jet along the boundary wall wasting potable water for over 12 hours."),
            ("Seepage around overhead tank feeder line", "Persistent wet patch and algae growth indicating an underground supply pipe fracture."),
        ],
        "Drainage": [
            ("Choked stormwater drain grate", "Silt and plastic bags blocking the roadside nallah inlet, causing ankle-deep waterlogging."),
            ("Overflowing sewer manhole near crossing", "Backflow from main line creating unsanitary standing water at the T-junction."),
            ("Missing iron cover on storm drain", "Open roadside drain pit posing a severe safety risk to pedestrians and cyclists at night."),
            ("Stagnant rainwater on internal sector road", "Poor camber and blocked catch basin leaving runoff pooled for over 24 hours."),
        ],
        "Streetlights": [
            ("Five consecutive LED streetlights non-functional", "Complete darkness along a 200-meter stretch creating safety concerns for evening commuters."),
            ("Flickering high-mast light at chowk", "Overhead junction lamp cycling on and off continuously after dusk."),
            ("Damaged streetlight pole junction box", "Exposed wiring inside open feeder box at street corner near school bus stop."),
            ("Park perimeter lighting offline", "Walking track lights in community green belt have not switched on for four evenings."),
        ],
        "Public infrastructure": [
            ("Broken seating benches in neighborhood park", "Wooden and cast-iron slats damaged in the senior citizen walking zone."),
            ("Damaged bus queue shelter glass panel", "Side polycarbonate sheet shattered near main road stop; debris needs safe clearance."),
            ("Bent pedestrian median guardrail", "Central divider railing deformed after vehicle scrape near pedestrian crossing."),
            ("Faded school zone warning signboard", "Reflective paint worn off near crossing, reducing early-morning visibility."),
        ],
        "Other": [
            ("Fallen neem branch blocking side lane", "Heavy tree limb partially obstructing parked vehicles and pedestrians after strong winds."),
            ("Unattended stray cattle hazard at roundabout", "Multiple animals resting on blind turn near market exit during evening rush."),
        ],
    }

    streets = [
        "Golf Course Road", "Golf Course Extension Rd", "Mehrauli-Gurgaon Road", "Sohna Road",
        "Dwarka Expressway Service Rd", "Old Delhi Road", "IFFCO Chowk Link Rd", "Rajiv Chowk Flyover Approach",
        "Subhash Chowk Marg", "Vatika Chowk Crossing", "Hero Honda Chowk Service Ln", "Carterpuri Marg",
        "Vyapar Kendra Marg", "Basai Road", "Atul Kataria Chowk Rd", "Udyog Vihar Phase III Rd"
    ]

    citizen_ids = [u[0] for u in demo_users if u[6] == 1]
    officer_user_ids = [u[0] for u in demo_users if u[6] in (2, 3)]

    lines = []
    lines.append("-- ============================================================================")
    lines.append("-- CivicPulse — Synthetic DEMO DATA Seed (Entire Gurugram Region)")
    lines.append("-- NOTE: All records here are synthetic demonstration data (is_demo_data = TRUE)")
    lines.append("-- ============================================================================\n")

    for r_id, name, desc in roles:
        lines.append(
            f"INSERT INTO roles (id, name, description) VALUES ({r_id}, {sql_str(name)}, {sql_str(desc)}) "
            f"ON CONFLICT (id) DO NOTHING;"
        )
    lines.append("SELECT setval(pg_get_serial_sequence('roles', 'id'), (SELECT MAX(id) FROM roles));\n")

    for d_id, code, name, desc, email, sla in departments:
        lines.append(
            f"INSERT INTO departments (id, code, name, description, contact_email, sla_hours) VALUES "
            f"({d_id}, {sql_str(code)}, {sql_str(name)}, {sql_str(desc)}, {sql_str(email)}, {sla}) "
            f"ON CONFLICT (id) DO NOTHING;"
        )
    lines.append("SELECT setval(pg_get_serial_sequence('departments', 'id'), (SELECT MAX(id) FROM departments));\n")

    for l_id, nb, ward, dist, lat, lng, grid, pop in locations:
        lines.append(
            f"INSERT INTO locations (id, neighborhood, ward_code, district, center_lat, center_lng, grid_cell_id, population_estimate) VALUES "
            f"({l_id}, {sql_str(nb)}, {sql_str(ward)}, {sql_str(dist)}, {lat}, {lng}, {sql_str(grid)}, {pop}) "
            f"ON CONFLICT (id) DO NOTHING;"
        )
    lines.append("SELECT setval(pg_get_serial_sequence('locations', 'id'), (SELECT MAX(id) FROM locations));\n")

    for uid, fname, email, raw_pw, phone, nb, role_id in demo_users:
        pw_hash = pbkdf2_hash(raw_pw, f"civicpulse-demo-salt-{email}")
        lines.append(
            f"INSERT INTO users (id, full_name, email, password_hash, phone, neighborhood, role_id, is_active) VALUES "
            f"({sql_str(uid)}::uuid, {sql_str(fname)}, {sql_str(email)}, {sql_str(pw_hash)}, {sql_str(phone)}, {sql_str(nb)}, {role_id}, TRUE) "
            f"ON CONFLICT (email) DO NOTHING;"
        )
    lines.append("")

    for oid, uid, did, badge, title in officers:
        lines.append(
            f"INSERT INTO officers (id, user_id, department_id, badge_number, title) VALUES "
            f"({sql_str(oid)}::uuid, {sql_str(uid)}::uuid, {did}, {sql_str(badge)}, {sql_str(title)}) "
            f"ON CONFLICT (badge_number) DO NOTHING;"
        )
    lines.append("")

    complaints_sql = []
    history_sql = []
    assignments_sql = []
    notifications_sql = []

    categories = list(templates.keys())
    cat_weights = [0.26, 0.20, 0.14, 0.14, 0.13, 0.09, 0.04]
    counter = 1001

    def add_complaint(
        cat: str,
        loc_idx: int,
        submitted_at: datetime,
        force_status: str | None = None,
        force_priority: str | None = None,
        hotspot_jitter: float = 0.0065,
    ):
        nonlocal counter
        counter += 1
        cid = det_uuid(f"complaint-{counter}")
        tcode = f"CP-2026-{counter:05d}"
        loc = locations[loc_idx]
        nb = loc[1]
        lat = round(loc[4] + rng.uniform(-hotspot_jitter, hotspot_jitter), 6)
        lng = round(loc[5] + rng.uniform(-hotspot_jitter, hotspot_jitter), 6)
        title_base, desc_base = rng.choice(templates[cat])
        plot_num = rng.randint(12, 480)
        street = rng.choice(streets)
        address = f"Plot {plot_num}, {street}, {nb}, Gurugram"
        title = f"{title_base} — {street}"
        desc = f"[DEMO DATA] {desc_base} Reported near {address}."

        citizen_id = rng.choice(citizen_ids)
        dept_id = category_to_dept[cat]

        age_days = (now - submitted_at).total_seconds() / 86400.0
        if force_status:
            status = force_status
        elif age_days > 14:
            status = rng.choices(["Resolved", "In Progress", "Assigned"], weights=[0.84, 0.11, 0.05])[0]
        elif age_days > 4:
            status = rng.choices(["Resolved", "In Progress", "Assigned", "Under Review"], weights=[0.42, 0.28, 0.20, 0.10])[0]
        else:
            status = rng.choices(["Pending", "Under Review", "Assigned", "In Progress", "Resolved"], weights=[0.35, 0.25, 0.20, 0.12, 0.08])[0]

        priority = force_priority or rng.choices(["Low", "Medium", "High", "Critical"], weights=[0.18, 0.46, 0.27, 0.09])[0]

        resolved_at = None
        res_notes = None
        if status == "Resolved":
            res_hours = rng.uniform(8.0, 96.0)
            resolved_at = min(now - timedelta(minutes=15), submitted_at + timedelta(hours=res_hours))
            res_notes = f"Field maintenance crew completed inspection and repair for {cat.lower()} issue in {nb}."

        assigned_dept = dept_id if status in ("Assigned", "In Progress", "Resolved") else None

        complaints_sql.append(
            f"INSERT INTO complaints (id, tracking_code, citizen_id, location_id, department_id, title, description, category, status, priority, address_text, neighborhood, latitude, longitude, resolution_notes, is_demo_data, submitted_at, resolved_at, created_at, updated_at) VALUES ("
            f"{sql_str(cid)}::uuid, {sql_str(tcode)}, {sql_str(citizen_id)}::uuid, {loc[0]}, {assigned_dept if assigned_dept else 'NULL'}, "
            f"{sql_str(title)}, {sql_str(desc)}, {sql_str(cat)}, {sql_str(status)}, {sql_str(priority)}, {sql_str(address)}, {sql_str(nb)}, "
            f"{lat}, {lng}, {sql_str(res_notes)}, TRUE, {sql_str(submitted_at.isoformat())}, {sql_str(resolved_at.isoformat()) if resolved_at else 'NULL'}, "
            f"{sql_str(submitted_at.isoformat())}, {sql_str((resolved_at or submitted_at).isoformat())}"
            f") ON CONFLICT (tracking_code) DO NOTHING;"
        )

        chain = ["Pending"]
        if status in ("Under Review", "Assigned", "In Progress", "Resolved"):
            chain.append("Under Review")
        if status in ("Assigned", "In Progress", "Resolved"):
            chain.append("Assigned")
        if status in ("In Progress", "Resolved"):
            chain.append("In Progress")
        if status == "Resolved":
            chain.append("Resolved")

        prev = None
        step_time = submitted_at
        for idx, st in enumerate(chain):
            hid = det_uuid(f"hist-{counter}-{idx}")
            actor = citizen_id if st == "Pending" else rng.choice(officer_user_ids)
            note = "Complaint submitted by resident." if st == "Pending" else f"Status updated to {st}."
            if st == "Resolved" and res_notes:
                note = res_notes
            history_sql.append(
                f"INSERT INTO complaint_status_history (id, complaint_id, previous_status, new_status, changed_by, notes, changed_at) VALUES ("
                f"{sql_str(hid)}::uuid, {sql_str(cid)}::uuid, {sql_str(prev)}, {sql_str(st)}, {sql_str(actor)}::uuid, {sql_str(note)}, {sql_str(step_time.isoformat())}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )
            prev = st
            step_time = min(now, step_time + timedelta(hours=rng.uniform(2, 18)))

        if assigned_dept:
            aid = det_uuid(f"assign-{counter}")
            off_id = officers[assigned_dept % len(officers)][0]
            assign_by = rng.choice(officer_user_ids)
            assignments_sql.append(
                f"INSERT INTO complaint_assignments (id, complaint_id, department_id, officer_id, assigned_by, priority, notes, assigned_at) VALUES ("
                f"{sql_str(aid)}::uuid, {sql_str(cid)}::uuid, {assigned_dept}, {sql_str(off_id)}::uuid, {sql_str(assign_by)}::uuid, {sql_str(priority)}, 'Routed via municipal dispatch.', {sql_str((submitted_at + timedelta(hours=3)).isoformat())}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )

        if counter <= 1015 or counter >= 1860:
            nid = det_uuid(f"notif-{counter}")
            notifications_sql.append(
                f"INSERT INTO notifications (id, user_id, complaint_id, notification_type, title, message, is_read, created_at) VALUES ("
                f"{sql_str(nid)}::uuid, {sql_str(citizen_id)}::uuid, {sql_str(cid)}::uuid, 'status_update', "
                f"{sql_str(f'{tcode}: {status}')}, {sql_str(f'Your issue \"{title}\" is currently {status}.')}, {str(status == 'Resolved').upper()}, {sql_str((resolved_at or submitted_at).isoformat())}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )

    for _ in range(760):
        days_ago = rng.uniform(7.5, 180.0)
        sub_at = now - timedelta(days=days_ago, hours=rng.uniform(0, 23))
        cat = rng.choices(categories, weights=cat_weights)[0]
        loc_idx = rng.randrange(len(locations))
        if loc_idx == 13 and cat == "Water leakage" and days_ago < 21:
            cat = "Roads and potholes"
        if loc_idx == 22 and cat == "Drainage" and days_ago < 21:
            cat = "Streetlights"
        add_complaint(cat, loc_idx, sub_at)

    for wk in range(2, 13):
        for _ in range(rng.randint(4, 5)):
            sub_at = now - timedelta(days=wk * 7 + rng.uniform(0, 6.5), hours=rng.uniform(0, 20))
            add_complaint("Water leakage", 13, sub_at, hotspot_jitter=0.004)

    for wk in range(2, 13):
        for _ in range(rng.randint(2, 3)):
            sub_at = now - timedelta(days=wk * 7 + rng.uniform(0, 6.5), hours=rng.uniform(0, 20))
            add_complaint("Drainage", 22, sub_at, hotspot_jitter=0.005)

    for _ in range(35):
        sub_at = now - timedelta(days=rng.uniform(0.1, 5.8), hours=rng.uniform(0, 12))
        st = rng.choices(["Pending", "Under Review", "Assigned", "In Progress"], weights=[0.40, 0.25, 0.20, 0.15])[0]
        prio = rng.choices(["High", "Critical", "Medium"], weights=[0.50, 0.35, 0.15])[0]
        add_complaint("Water leakage", 13, sub_at, force_status=st, force_priority=prio, hotspot_jitter=0.0025)

    for _ in range(24):
        sub_at = now - timedelta(days=rng.uniform(0.1, 5.8), hours=rng.uniform(0, 12))
        st = rng.choices(["Pending", "Under Review", "Assigned", "In Progress"], weights=[0.42, 0.25, 0.20, 0.13])[0]
        prio = rng.choices(["High", "Critical", "Medium"], weights=[0.48, 0.32, 0.20])[0]
        add_complaint("Drainage", 22, sub_at, force_status=st, force_priority=prio, hotspot_jitter=0.003)

    for _ in range(36):
        sub_at = now - timedelta(days=rng.uniform(0.1, 5.5), hours=rng.uniform(0, 10))
        cat = rng.choices(categories, weights=cat_weights)[0]
        loc_idx = rng.choice([0, 1, 2, 4, 6, 8, 10, 14, 15, 16, 18, 20, 23])
        add_complaint(cat, loc_idx, sub_at)

    lines.extend(complaints_sql)
    lines.append("")
    lines.extend(history_sql)
    lines.append("")
    lines.extend(assignments_sql)
    lines.append("")
    lines.extend(notifications_sql)
    lines.append("")

    announcements = [
        (det_uuid("ann-1"), "Night Asphalt Resurfacing in Sector 14 & Old Delhi Rd", "DEMO DATA: Road Maintenance crews are resurfacing damaged patches along Old Delhi Road and Sector 14 Market between 11 PM and 5 AM.", 1, "Sector 14", "Maintenance"),
        (det_uuid("ann-2"), "Water Pipeline Inspection — Sushant Lok Phase 1", "DEMO DATA: Elevated water leakage alerts detected near Vyapar Kendra Marg. Engineering teams are inspecting supply valves.", 3, "Sushant Lok Phase 1", "Advisory"),
        (det_uuid("ann-3"), "Stormwater Desilting Drive on Dwarka Expressway", "DEMO DATA: Drainage teams are clearing catch basins across Sectors 102-109 ahead of forecast rain.", 4, "Dwarka Expy (Sec 102-109)", "Advisory"),
        (det_uuid("ann-4"), "Smart LED Streetlight Upgrade on MG Road & Sohna Rd", "DEMO DATA: Electricity & Streetlights teams are replacing 180 legacy fixtures between Sikanderpur and Vatika Chowk.", 5, "MG Road (Sikanderpur)", "Info"),
    ]
    for aid, title, summary, did, nb, sev in announcements:
        lines.append(
            f"INSERT INTO civic_announcements (id, title, summary, department_id, neighborhood, severity, is_demo_data) VALUES "
            f"({sql_str(aid)}::uuid, {sql_str(title)}, {sql_str(summary)}, {did}, {sql_str(nb)}, {sql_str(sev)}, TRUE) "
            f"ON CONFLICT (id) DO NOTHING;"
        )

    out_path = os.path.join(os.path.dirname(__file__), "002_seed_demo_data.sql")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"Generated {out_path} with {counter - 1001} citywide Gurugram synthetic DEMO complaints across {len(locations)} sectors.")


if __name__ == "__main__":
    main()
