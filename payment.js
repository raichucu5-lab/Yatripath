// Needs, in the page <head> (before this file):
//   <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
//   <script src="api.js"></script>

// 1) Called on booking.html after the user fills passenger details.
//    `pending` is what search.js already saved in sessionStorage.
async function createBooking(pending, passengers) {
  const leg = pending.legs[0];                       // single-mode booking
  return api("/bookings", {
    method: "POST",
    body: {
      route_id: Number(pending.routeId),
      class_code: leg.travelClass,                   // e.g. "3a"
      travel_date: pending.departure,                // "YYYY-MM-DD"
      passengers,                                    // [{name, age, gender}]
    },
  });                                                // -> { pnr, total_amount, expires_at, ... }
}

// 2) Called when the user presses "Pay now".
async function payForBooking(pnr, user) {
  const o = await api(`/bookings/${pnr}/pay`, { method: "POST" });

  const rzp = new Razorpay({
    key: o.key_id,
    order_id: o.order_id,
    amount: o.amount,
    currency: o.currency,
    name: "YatriPath",
    description: `Booking ${o.pnr}`,
    prefill: { name: user?.name, email: user?.email, contact: user?.phone },
    handler: async (resp) => {
      // resp = { razorpay_payment_id, razorpay_order_id, razorpay_signature }
      try {
        await api("/payments/verify", { method: "POST", body: resp });
        window.location.href = `ticket.html?pnr=${o.pnr}`;
      } catch (e) {
        alert("Payment received but confirmation failed: " + e.message +
              ". Your booking will be confirmed shortly; check My Bookings.");
      }
    },
    modal: { ondismiss: () => console.log("Checkout closed") },
  });
  rzp.on("payment.failed", (r) => alert("Payment failed: " + r.error.description));
  rzp.open();
}