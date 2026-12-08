"""
Adds routes for every city pair that has no routes yet.
Safe to run more than once: it never touches pairs that already exist,
so your current routes, bookings and payments stay as they are.

Run from the backend folder:   python seed_more_routes.py
"""
from math import radians, sin, cos, asin, sqrt
from database import SessionLocal, Base, engine, Station, Route, RouteClass

Base.metadata.create_all(bind=engine)

# approximate latitude, longitude of each city
CITIES = {
    "Kolkata": (22.57, 88.36), "New Delhi": (28.61, 77.21), "Mumbai": (19.08, 72.88),
    "Bengaluru": (12.97, 77.59), "Chennai": (13.08, 80.27), "Hyderabad": (17.39, 78.49),
    "Pune": (18.52, 73.86), "Jaipur": (26.91, 75.79), "Lucknow": (26.85, 80.95),
    "Bhubaneswar": (20.30, 85.82), "Patna": (25.59, 85.14), "Guwahati": (26.14, 91.74),
    "Siliguri": (26.73, 88.40), "Darjeeling": (27.04, 88.26), "Durgapur": (23.52, 87.31),
}

# same fares and seats as seed.py
TRAIN = {"2s": ("2S — Second Sitting", 0.20, 42), "sl": ("SL — Sleeper", 0.45, 35),
         "cc": ("CC — AC Chair Car", 0.70, 24), "3e": ("3E — AC 3 Tier Economy", 0.80, 30),
         "3a": ("3A — AC 3 Tier", 1.00, 18), "2a": ("2A — AC 2 Tier", 1.50, 12),
         "1a": ("1A — AC First Class", 2.40, 6)}
BUS = {"seater": ("Non-AC Seater", 0.60, 40), "ac-seater": ("AC Seater", 0.80, 36),
       "sleeper": ("Non-AC Sleeper", 0.80, 24), "ac-sleeper": ("AC Sleeper", 1.10, 20)}
FLIGHT = {"economy": ("Economy", 1.0, 120), "premium-economy": ("Premium Economy", 1.5, 24),
          "business": ("Business", 3.0, 12)}


def road_km(a, b):
    """Straight-line distance x 1.25 to approximate road/rail distance."""
    (la1, lo1), (la2, lo2) = CITIES[a], CITIES[b]
    p1, p2 = radians(la1), radians(la2)
    h = sin((p2 - p1) / 2) ** 2 + cos(p1) * cos(p2) * sin((radians(lo2 - lo1)) / 2) ** 2
    return round(2 * 6371 * asin(sqrt(h)) * 1.25)


def hhmm(minutes):
    minutes %= 24 * 60
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def make_route(db, transport, operator, a, b, start, duration, classes):
    r = Route(transport=transport, operator=operator, origin=a, destination=b,
              depart_time=hhmm(start), arrive_time=hhmm(start + duration), duration_min=duration)
    db.add(r)
    db.flush()
    for code, (label, price, seats) in classes.items():
        db.add(RouteClass(route_id=r.id, code=code, label=label, price=price, seats=seats))


db = SessionLocal()

# make sure every city has its stations
for c in CITIES:
    for name, kind in ((f"{c} Railway Station", "train"), (f"{c} Bus Stand", "bus"), (f"{c} Airport", "flight")):
        if not db.query(Station).filter_by(name=name).first():
            db.add(Station(name=name, city=c, type=kind))

names = list(CITIES)
added_pairs = 0
for i, a in enumerate(names):
    for b in names[i + 1:]:
        already = db.query(Route).filter(
            ((Route.origin == a) & (Route.destination == b)) |
            ((Route.origin == b) & (Route.destination == a))
        ).first()
        if already:
            continue
        km = road_km(a, b)
        added_pairs += 1
        for src, dst in ((a, b), (b, a)):
            for start, op in ((6 * 60 + 30, "Rajdhani Express"), (18 * 60 + 45, "Superfast Express")):
                make_route(db, "train", op, src, dst, start, int(km / 55 * 60),
                           {k: (l, max(60, round(km * p / 10) * 10), s) for k, (l, p, s) in TRAIN.items()})
            for start, op in ((8 * 60, "State Roadways"), (21 * 60, "Night Rider Travels")):
                make_route(db, "bus", op, src, dst, start, int(km / 45 * 60),
                           {k: (l, max(150, round(km * p / 10) * 10), s) for k, (l, p, s) in BUS.items()})
            for start, op in ((10 * 60, "IndiGo"), (17 * 60 + 30, "Air India")):
                base = 2500 + km * 1.6
                make_route(db, "flight", op, src, dst, start, 60 + int(km / 700 * 60),
                           {k: (l, round(base * m / 100) * 100, s) for k, (l, m, s) in FLIGHT.items()})

db.commit()
print(f"Added {added_pairs} new city pairs. Total routes now: {db.query(Route).count()}")