// Needs api.js and https://checkout.razorpay.com/v1/checkout.js loaded first

// `pending` is the journey search.js saved in sessionStorage
async function createBooking(pending, passengers) {
  return api("/bookings", {
    method: "POST",
    body: {
      route_id: Number(pending.routeId),
      class_code: pending.legs[0].travelClass,   // e.g. "3a"
      travel_date: pending.departure,            // "YYYY-MM-DD"
      passengers                                 // [{name, age, gender}]
    }
  });
}

async function payForBooking(pnr, { user, onSuccess, onError, onDismiss }) {
  if (typeof Razorpay !== "function") {
    throw new Error("Razorpay Checkout did not load. Check your internet connection.");
  }

  const order = await api(`/bookings/${pnr}/pay`, { method: "POST" });

  const checkout = new Razorpay({
    key: order.key_id,
    order_id: order.order_id,
    amount: order.amount,
    currency: order.currency,
    name: "YatriPath",
    description: `Booking ${order.pnr}`,
    prefill: { name: user?.name, email: user?.email, contact: user?.phone },
    handler: async (response) => {
      try {
        onSuccess(await api("/payments/verify", { method: "POST", body: response }));
      } catch (error) {
        onError(`Payment made but not verified (PNR ${order.pnr}): ${error.message}. Do not pay again.`);
      }
    },
    modal: { ondismiss: onDismiss }
  });

  checkout.on("payment.failed", (r) => console.warn("Payment failed:", r.error.description));
  checkout.open();
}
