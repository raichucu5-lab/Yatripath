from datetime import date

import bcrypt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func
from auth import create_token, get_current_user
from bookings import payments, router as bookings_router, seats_taken
from database import Base, engine, get_db, User, Station, Route, RouteClass

load_dotenv()

app = FastAPI()
Base.metadata.create_all(bind=engine)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500", "http://localhost:5500",
        "http://127.0.0.1:5501", "http://localhost:5501",
    ],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(bookings_router)
app.include_router(payments)


# ---------- schemas ----------
class LoginIn(BaseModel):
    email: str
    password: str


class RegisterIn(BaseModel):
    full_name: str
    email: str
    password: str
    date_of_birth: str | None = None
    phone: str | None = None


# ---------- routes ----------
@app.get("/")
def read_root():
    return {"status": "ok"}


@app.post("/auth/register", status_code=201)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    if len(data.password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters")
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    hashed = bcrypt.hashpw(data.password.encode(), bcrypt.gensalt()).decode()
    user = User(
        full_name=data.full_name.strip(),
        email=email,
        password_hash=hashed,
        date_of_birth=data.date_of_birth,
        phone=data.phone,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "ok": True,
        "access_token": create_token(user),
        "name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
    }



@app.post("/auth/login")
def login(data: LoginIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    user = db.query(User).filter_by(email=email).first()
    if not user or not bcrypt.checkpw(data.password.encode(), user.password_hash.encode()):
        raise HTTPException(status_code=401, detail="Wrong email or password")
    return {"access_token": create_token(user), "name": user.full_name, "role": user.role}


@app.get("/auth/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "name": user.full_name, "email": user.email,
            "phone": user.phone, "role": user.role}


@app.get("/stations")
def list_stations(db: Session = Depends(get_db)):
    rows = db.query(Station).order_by(Station.city).all()
    return [{"id": s.id, "name": s.name, "city": s.city, "type": s.type} for s in rows]



@app.get("/search")
def search(origin: str, destination: str, transport: str = "all",
           date: date | None = None, db: Session = Depends(get_db)):
    q = db.query(Route).filter(
        func.lower(Route.origin) == origin.strip().lower(),
        func.lower(Route.destination) == destination.strip().lower(),
    )
    if transport in ("train", "bus", "flight"):
        q = q.filter(Route.transport == transport)
    result = []
    for r in q.order_by(Route.depart_time).all():
        classes = (db.query(RouteClass).filter_by(route_id=r.id)
                   .order_by(RouteClass.price).all())
        result.append({
            "id": r.id, "transport": r.transport, "operator": r.operator,
            "origin": r.origin, "destination": r.destination,
            "depart_time": r.depart_time, "arrive_time": r.arrive_time,
            "duration_min": r.duration_min,
            "classes": [{"id": c.id, "code": c.code, "label": c.label, "price": c.price,
                         # with a date, show seats actually left on that day
                         "seats": c.seats - seats_taken(db, c.id, date) if date else c.seats}
                        for c in classes],
        })
    return result