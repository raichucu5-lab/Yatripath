import json
import os
import secrets
import string
from datetime import date, timedelta

import razorpay
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from auth import get_current_user
from database import Booking, Passenger, Payment, Route, RouteClass, User, get_db, utcnow

HOLD_MINUTES = 10  # how long seats are held while the user pays

router = APIRouter(prefix="/bookings", tags=["bookings"])
payments = APIRouter(prefix="/payments", tags=["payments"])


# ---------- helpers ----------
def seats_taken(db: Session, class_id: int, travel_date: date) -> int:
    """Seats used on that class + date: confirmed bookings and still-valid holds."""
    n = (
        db.query(func.count(Passenger.id))
        .join(Booking, Booking.id == Passenger.booking_id)
        .filter(
            Booking.class_id == class_id,
            Booking.travel_date == travel_date,
            or_(
                Booking.status == "confirmed",
                and_(Booking.status == "pending", Booking.expires_at > utcnow()),
            ),
        )
        .scalar()
    )
    return n or 0


def new_pnr(db: Session) -> str:
    alphabet = string.ascii_uppercase + string.digits
    while True:
        pnr = "".join(secrets.choice(alphabet) for _ in range(10))
        if not db.query(Booking.id).filter_by(pnr=pnr).first():
            return pnr


def razorpay_client() -> razorpay.Client:
    key, secret = os.getenv("RAZORPAY_KEY_ID"), os.getenv("RAZORPAY_KEY_SECRET")
    if not key or not secret:
        raise HTTPException(503, "Payments are not configured")
    return razorpay.Client(auth=(key, secret))


def booking_out(db: Session, b: Booking) -> dict:
    route = db.get(Route, b.route_id)
    cls = db.get(RouteClass, b.class_id)
    pax = db.query(Passenger).filter_by(booking_id=b.id).order_by(Passenger.id).all()
    return {
        "pnr": b.pnr,
        "status": b.status,
        "travel_date": b.travel_date.isoformat(),
        "total_amount": b.total_amount,
        "expires_at": b.expires_at.isoformat() if b.expires_at else None,
        "route": {
            "transport": route.transport, "operator": route.operator,
            "origin": route.origin, "destination": route.destination,
            "depart_time": route.depart_time, "arrive_time": route.arrive_time,
        },
        "class": {"code": cls.code, "label": cls.label, "price": cls.price},
        "passengers": [{"name": p.name, "age": p.age, "gender": p.gender, "seat_no": p.seat_no}
                       for p in pax],
    }


def owned_booking(db: Session, pnr: str, user: User) -> Booking:
    b = db.query(Booking).filter_by(pnr=pnr.upper()).first()
    if not b or b.user_id != user.id:
        raise HTTPException(404, "Booking not found")
    return b


def confirm_booking(db: Session, pay: Payment, b: Booking, payment_id: str) -> None:
    """Idempotent: safe to call from both /payments/verify and the webhook."""
    if pay.status == "paid" or b.status == "confirmed":
        return
    pay.payment_id = payment_id
    pay.status = "paid"
    if b.status == "pending":
        b.status = "confirmed"
    else:
        # Hold expired (or cancelled) before the money arrived: re-check seats.
        cls = db.query(RouteClass).filter_by(id=b.class_id).with_for_update().one()
        n = db.query(func.count(Passenger.id)).filter_by(booking_id=b.id).scalar()
        if b.status == "expired" and cls.seats - seats_taken(db, cls.id, b.travel_date) >= n:
            b.status = "confirmed"
        else:
            b.status = "refund_due"  # paid but no seats: refund this manually / via job
    db.commit()


# ---------- schemas ----------
class PassengerIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    age: int = Field(ge=0, le=120)
    gender: str = Field(pattern="^(male|female|other)$")


class BookingIn(BaseModel):
    route_id: int
    class_code: str
    travel_date: date
    passengers: list[PassengerIn] = Field(min_length=1, max_length=6)


class VerifyIn(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


# ---------- bookings ----------
@router.post("", status_code=201)
def create_booking(data: BookingIn, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    if data.travel_date < date.today():
        raise HTTPException(422, "Travel date is in the past")

    # Lock this class row so two people can't grab the last seat at the same time.
    cls = (db.query(RouteClass)
           .filter_by(route_id=data.route_id, code=data.class_code)
           .with_for_update().first())
    if not cls:
        raise HTTPException(404, "Route or class not found")

    count = len(data.passengers)
    left = cls.seats - seats_taken(db, cls.id, data.travel_date)
    if count > left:
        raise HTTPException(409, f"Only {max(left, 0)} seat(s) left in this class")

    b = Booking(
        pnr=new_pnr(db), user_id=user.id, route_id=data.route_id, class_id=cls.id,
        travel_date=data.travel_date,
        total_amount=cls.price * count,      # always priced on the server, never from the browser
        status="pending", expires_at=utcnow() + timedelta(minutes=HOLD_MINUTES),
    )
    db.add(b)
    db.flush()
    for p in data.passengers:
        db.add(Passenger(booking_id=b.id, name=p.name.strip(), age=p.age, gender=p.gender))
    db.commit()
    return booking_out(db, b)


@router.get("")
def my_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (db.query(Booking).filter_by(user_id=user.id)
            .order_by(Booking.created_at.desc()).all())
    return [booking_out(db, b) for b in rows]


@router.get("/{pnr}")
def get_booking(pnr: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return booking_out(db, owned_booking(db, pnr, user))


@router.post("/{pnr}/pay")
def start_payment(pnr: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Create (or reuse) a Razorpay order for this booking."""
    b = owned_booking(db, pnr, user)
    if b.status != "pending":
        raise HTTPException(409, f"Booking is {b.status}")
    if b.expires_at and b.expires_at < utcnow():
        b.status = "expired"
        db.commit()
        raise HTTPException(410, "Seat hold expired, please search and book again")

    pay = db.query(Payment).filter_by(booking_id=b.id, status="created").first()
    if not pay:
        order = razorpay_client().order.create({
            "amount": b.total_amount * 100,          # Razorpay wants paise
            "currency": "INR",
            "receipt": b.pnr,
            "notes": {"pnr": b.pnr},
        })
        pay = Payment(booking_id=b.id, order_id=order["id"], amount=b.total_amount)
        db.add(pay)
        db.commit()
    return {"order_id": pay.order_id, "amount": pay.amount * 100, "currency": "INR",
            "key_id": os.getenv("RAZORPAY_KEY_ID"), "pnr": b.pnr}


@router.post("/{pnr}/cancel")
def cancel_booking(pnr: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    b = owned_booking(db, pnr, user)
    if b.status not in ("pending", "confirmed"):
        raise HTTPException(409, f"Booking is already {b.status}")
    was_confirmed = b.status == "confirmed"
    b.status = "cancelled"
    if was_confirmed:
        pay = db.query(Payment).filter_by(booking_id=b.id, status="paid").first()
        if pay and pay.payment_id:
            # Full refund. Add your own cancellation-fee rules here.
            razorpay_client().payment.refund(pay.payment_id, {"amount": pay.amount * 100})
            pay.status = "refunded"
    db.commit()
    return booking_out(db, b)


# ---------- payments ----------
@payments.post("/verify")
def verify_payment(data: VerifyIn, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Called by the browser after Razorpay Checkout succeeds."""
    pay = db.query(Payment).filter_by(order_id=data.razorpay_order_id).first()
    b = db.get(Booking, pay.booking_id) if pay else None
    if not pay or b.user_id != user.id:
        raise HTTPException(404, "Payment not found")
    try:
        razorpay_client().utility.verify_payment_signature({
            "razorpay_order_id": data.razorpay_order_id,
            "razorpay_payment_id": data.razorpay_payment_id,
            "razorpay_signature": data.razorpay_signature,
        })
    except razorpay.errors.SignatureVerificationError:
        pay.status = "failed"
        db.commit()
        raise HTTPException(400, "Payment signature check failed")
    confirm_booking(db, pay, b, data.razorpay_payment_id)
    return booking_out(db, b)


@payments.post("/webhook")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    """Safety net: confirms the booking even if the user closes the tab after paying.
    Set this URL + RAZORPAY_WEBHOOK_SECRET in the Razorpay dashboard (event: order.paid)."""
    body = (await request.body()).decode()
    sig = request.headers.get("X-Razorpay-Signature", "")
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")
    try:
        razorpay_client().utility.verify_webhook_signature(body, sig, secret)
    except razorpay.errors.SignatureVerificationError:
        raise HTTPException(400, "Bad signature")

    event = json.loads(body)
    if event.get("event") == "order.paid":
        entity = event["payload"]
        order_id = entity["order"]["entity"]["id"]
        payment_id = entity["payment"]["entity"]["id"]
        pay = db.query(Payment).filter_by(order_id=order_id).first()
        if pay:
            confirm_booking(db, pay, db.get(Booking, pay.booking_id), payment_id)
    return {"ok": True}