import os
from datetime import date, datetime, timezone
from dotenv import load_dotenv
from sqlalchemy import create_engine, String, ForeignKey, Date, DateTime
from sqlalchemy.orm import sessionmaker, DeclarativeBase, Mapped, mapped_column

load_dotenv()
engine = create_engine(os.getenv("DATABASE_URL"))
SessionLocal = sessionmaker(bind=engine)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(120), unique=True)
    password_hash: Mapped[str] = mapped_column(String(100))
    date_of_birth: Mapped[str | None] = mapped_column(String(20))
    phone: Mapped[str | None] = mapped_column(String(30))
    role: Mapped[str] = mapped_column(String(20), default="traveller")


class Station(Base):
    __tablename__ = "stations"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    city: Mapped[str] = mapped_column(String(100))
    type: Mapped[str] = mapped_column(String(20))


class Route(Base):
    __tablename__ = "routes"
    id: Mapped[int] = mapped_column(primary_key=True)
    transport: Mapped[str] = mapped_column(String(10))      # train / bus / flight
    operator: Mapped[str] = mapped_column(String(100))
    origin: Mapped[str] = mapped_column(String(100))
    destination: Mapped[str] = mapped_column(String(100))
    depart_time: Mapped[str] = mapped_column(String(5))     # "06:30"
    arrive_time: Mapped[str] = mapped_column(String(5))
    duration_min: Mapped[int]


class RouteClass(Base):
    __tablename__ = "route_classes"
    id: Mapped[int] = mapped_column(primary_key=True)
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id"))
    code: Mapped[str] = mapped_column(String(30))           # "3a", "economy"
    label: Mapped[str] = mapped_column(String(60))
    price: Mapped[int]
    seats: Mapped[int]


def utcnow() -> datetime:
    """Naive UTC time, matching the TIMESTAMP (without time zone) columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    pnr: Mapped[str] = mapped_column(String(10), unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id"))
    class_id: Mapped[int] = mapped_column(ForeignKey("route_classes.id"))
    travel_date: Mapped[date] = mapped_column(Date)
    total_amount: Mapped[int]                                   # rupees
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending|confirmed|cancelled|expired|refund_due
    expires_at: Mapped[datetime | None] = mapped_column(DateTime)       # seat-hold deadline while pending
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Passenger(Base):
    __tablename__ = "passengers"
    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"))
    name: Mapped[str] = mapped_column(String(100))
    age: Mapped[int]
    gender: Mapped[str] = mapped_column(String(10))
    seat_no: Mapped[str | None] = mapped_column(String(10))


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"))
    provider: Mapped[str] = mapped_column(String(20), default="razorpay")
    order_id: Mapped[str] = mapped_column(String(60), unique=True)
    payment_id: Mapped[str | None] = mapped_column(String(60))
    amount: Mapped[int]                                         # rupees
    status: Mapped[str] = mapped_column(String(20), default="created")  # created|paid|failed|refunded
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()