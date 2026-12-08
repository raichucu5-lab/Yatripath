
(() => {
  "use strict";

  
const savedTheme = localStorage.getItem("travelleon-theme");
const initialTheme = savedTheme === "dark" ? "dark" : "light";
const themeButton = document.querySelector("#theme-toggle");
const themeIcon = themeButton?.querySelector("i");

document.documentElement.dataset.theme = initialTheme;

if (themeIcon) {
    themeIcon.className = initialTheme === "dark"
        ? "fa-regular fa-sun"
        : "fa-regular fa-moon";
}

themeButton?.setAttribute(
    "aria-label",
    initialTheme === "dark"
        ? "Switch to light theme"
        : "Switch to dark theme"
);


themeButton?.addEventListener("click", function () {
    const currentTheme = document.documentElement.dataset.theme;
    const nextTheme = currentTheme === "dark" ? "light" : "dark";

    document.documentElement.dataset.theme = nextTheme;

    if (themeIcon) {
        themeIcon.className = nextTheme === "dark"
            ? "fa-regular fa-sun"
            : "fa-regular fa-moon";

        themeIcon.style.transform = nextTheme === "dark"
            ? "rotate(180deg)"
            : "rotate(360deg)";
    }

    themeButton.setAttribute(
        "aria-label",
        nextTheme === "dark"
            ? "Switch to light theme"
            : "Switch to dark theme"
    );

    localStorage.setItem("travelleon-theme", nextTheme);
});



  const $ = (id) => document.getElementById(id);
    function getStoredProfile() {
    try {
      return JSON.parse(localStorage.getItem("userProfile") || "{}");
    } catch {
      return {};
    }
  }

  function isUserLoggedIn() {
    const profile = getStoredProfile();
    const token = localStorage.getItem("token");
    const name = profile.full_name || localStorage.getItem("userName") || "";
    return Boolean(token && token !== "undefined" && name);
  }

  // Booking requires an authenticated user
  if (!isUserLoggedIn()) {
    sessionStorage.setItem("yatripath-auth-redirect", "booking.html");
    window.location.href = "index.html#login";
    return;
  }

  const userProfile = getStoredProfile();

  // Navbar profile menu & mobile menu
  const userNav = $("user-nav");
  const userGreeting = $("user-greeting");
  const profileToggle = $("profile-menu-toggle");
  const profileDropdown = $("profile-dropdown");
  const mobileMenuToggle = $("mobile-menu-toggle");
  const navbar = document.querySelector(".NAVBAR");

  if (userNav) userNav.hidden = false;
  if (userGreeting) {
    const fullName = userProfile.full_name || localStorage.getItem("userName") || "Traveller";
    userGreeting.textContent = `Hi, ${fullName.trim().split(/\s+/)[0]}`;
  }

  function closeProfileDropdown() {
    if (!profileDropdown || !profileToggle) return;
    profileDropdown.hidden = true;
    profileToggle.setAttribute("aria-expanded", "false");
    profileToggle.setAttribute("aria-label", "Open profile menu");
  }

  profileToggle?.addEventListener("click", () => {
    if (!profileDropdown) return;
    const opening = profileDropdown.hidden;
    profileDropdown.hidden = !opening;
    profileToggle.setAttribute("aria-expanded", String(opening));
    profileToggle.setAttribute(
      "aria-label",
      opening ? "Close profile menu" : "Open profile menu"
    );
  });

  $("edit-profile-btn")?.addEventListener("click", () => {
    window.location.href = "index.html#profile";
  });

  $("logout-btn")?.addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    localStorage.removeItem("userProfile");
    window.location.href = "index.html";
  });

  function closeMobileMenu() {
    if (!mobileMenuToggle || !navbar) return;
    navbar.classList.remove("MOBILE-MENU-OPEN");
    mobileMenuToggle.setAttribute("aria-expanded", "false");
    const icon = mobileMenuToggle.querySelector("i");
    if (icon) icon.className = "fa-solid fa-bars";
  }

  mobileMenuToggle?.addEventListener("click", () => {
    if (!navbar) return;
    const isOpen = navbar.classList.toggle("MOBILE-MENU-OPEN");
    mobileMenuToggle.setAttribute("aria-expanded", String(isOpen));
    const icon = mobileMenuToggle.querySelector("i");
    if (icon) icon.className = isOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars";
  });

  document.addEventListener("click", (event) => {
    if (userNav && !userNav.contains(event.target)) closeProfileDropdown();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeProfileDropdown();
      closeMobileMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 608) closeMobileMenu();
  });

  const params = new URLSearchParams(window.location.search);

  function readStoredJourney() {
    // Supports a selected journey saved by the results page.
    for (const key of ["selectedJourney", "selectedRoute"]) {
      try {
        const value = sessionStorage.getItem(key) || localStorage.getItem(key);
        if (value) {
          const parsed = JSON.parse(value);
          if (parsed && typeof parsed === "object") return parsed;
        }
      } catch (error) {
        console.warn(`Could not read ${key}:`, error);
      }
    }
    return {};
  }

  const savedJourney = readStoredJourney();
  const backLink = document.querySelector(".booking-back-link");
  if (backLink && savedJourney.returnTo) {
    backLink.href = savedJourney.returnTo;
  }

  try {
    const profile = JSON.parse(localStorage.getItem("userProfile") || "{}");
    if (profile.full_name && $("contact-name") && !$("contact-name").value) {
      $("contact-name").value = profile.full_name;
    }
    if (profile.email && $("contact-email") && !$("contact-email").value) {
      $("contact-email").value = profile.email;
    }
    if (profile.phone && $("contact-phone") && !$("contact-phone").value) {
      $("contact-phone").value = profile.phone;
    }
  } catch {
    // ignore invalid profile JSON
  }

  function firstValue(...values) {
    return values.find(
      (value) => value !== undefined && value !== null && String(value).trim() !== ""
    );
  }

  function numberValue(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : fallback;
  }

  function money(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(value);
  }

  function getParam(...names) {
    for (const name of names) {
      const value = params.get(name);
      if (value !== null && value.trim() !== "") return value;
    }
    return undefined;
  }

  function displayDate(value) {
    if (!value) return "Not selected";

    // Avoid interpreting date-only values as a different local day.
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (match) {
      const [, year, month, day] = match;
      return new Date(Number(year), Number(month) - 1, Number(day))
        .toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        });
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        });
  }

  const journey = {
    origin: firstValue(
      getParam("origin"),
      savedJourney.origin,
      savedJourney.from
    ),
    destination: firstValue(
      getParam("destination"),
      savedJourney.destination,
      savedJourney.to
    ),
    date: firstValue(
      getParam("departure"),
      getParam("date"),
      savedJourney.departure,
      savedJourney.date
    ),
    transport: firstValue(
      getParam("transport"),
      getParam("mode"),
      savedJourney.transport,
      savedJourney.mode,
      "Journey"
    ),
    operator: firstValue(
      getParam("operator"),
      savedJourney.operator,
      savedJourney.provider
    ),
    travelClass: firstValue(
      getParam("travelClass"),
      getParam("class"),
      savedJourney.travelClass,
      savedJourney.class,
      savedJourney.classLabel
    ),
    departTime: firstValue(
      getParam("departTime"),
      savedJourney.depart_time,
      savedJourney.departTime
    ),
    arriveTime: firstValue(
      getParam("arriveTime"),
      savedJourney.arrive_time,
      savedJourney.arriveTime
    )
  };

  // Support either a direct price or the selected class price.
  const rawPrice = firstValue(
    getParam("price"),
    savedJourney.selectedPrice,
    savedJourney.price,
    savedJourney.fare,
    savedJourney.selectedClass?.price
  );

  const price = numberValue(
    typeof rawPrice === "string"
      ? rawPrice.replace(/[₹,\s]/g, "")
      : rawPrice,
    0
  );

  function readCount(paramName, savedName, fallback) {
    const fromUrl = params.get(paramName);
    if (fromUrl !== null && fromUrl !== "") {
      return Math.min(9, Math.floor(numberValue(fromUrl, fallback)));
    }
    return Math.min(
      9,
      Math.floor(numberValue(savedJourney[savedName], fallback))
    );
  }

  const adults = Math.max(1, readCount("adults", "adults", 1));
  const children = readCount("children", "children", 0);
  const infants = readCount("infants", "infants", 0);
  const passengerCount = adults + children + infants;

  // Fallback for older homepage links that only pass "travellers".
  const legacyTravellers = params.get("travellers");
  const countsWereProvided =
    params.has("adults") ||
    params.has("children") ||
    params.has("infants") ||
    savedJourney.adults !== undefined ||
    savedJourney.children !== undefined ||
    savedJourney.infants !== undefined;

  const finalPassengerCount = !countsWereProvided && legacyTravellers
    ? Math.max(1, Math.min(27, Math.floor(numberValue(legacyTravellers, 1))))
    : passengerCount;

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value || "Not provided";
  }

  setText("booking-origin", journey.origin || "Select origin");
  setText("booking-destination", journey.destination || "Select destination");
  setText("booking-date", displayDate(journey.date));
  setText("booking-transport", journey.transport);
  setText("booking-operator", journey.operator || "Not provided");
  setText("booking-class", journey.travelClass || "Not selected");
  setText(
    "booking-depart-time",
    journey.departTime || "Departure time not provided"
  );
  setText(
    "booking-arrive-time",
    journey.arriveTime || "Arrival time not provided"
  );

  const connectorIcons = {
    flight: "✈",
    train: "🚆",
    bus: "🚌",
    multimodal: "⇄"
  };
  const transportKey = String(journey.transport || "").toLowerCase();
  setText("booking-connector-icon", connectorIcons[transportKey] || "→");


  if (!journey.origin || !journey.destination) {
    const notice = $("journey-notice");
    if (notice) notice.hidden = false;
  }

  const passengerList = $("passenger-list");

  function addField({ label, name, type = "text", placeholder, required = true, autocomplete }) {
    const wrapper = document.createElement("div");
    wrapper.className = "booking-field";

    const inputId = name;
    const labelElement = document.createElement("label");
    labelElement.htmlFor = inputId;
    labelElement.textContent = label;

    const input = document.createElement("input");
    input.id = inputId;
    input.name = name;
    input.type = type;
    input.placeholder = placeholder || "";
    input.required = required;
    if (autocomplete) input.autocomplete = autocomplete;

    wrapper.append(labelElement, input);
    return wrapper;
  }

    function calculateAgeFromDob(dob) {
    if (!dob) return "";
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dob));
    if (!match) return "";
    const today = new Date();
    let age = today.getFullYear() - Number(match[1]);
    const monthDiff = today.getMonth() - (Number(match[2]) - 1);
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < Number(match[3]))) {
      age--;
    }
    return age >= 12 && age <= 120 ? String(age) : "";
  }

  function createPassengerForm(index, type) {
    const block = document.createElement("section");
    block.className = "passenger-block";

    const header = document.createElement("div");
    header.className = "passenger-block-header";

    const heading = document.createElement("h3");
    const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
    heading.textContent = `${typeLabel} ${index}`;
    header.appendChild(heading);

    const fields = document.createElement("div");
    fields.className = "booking-fields";

    fields.append(
      addField({
        label: "Full name",
        name: `passenger-${type}-${index}-name`,
        placeholder: "As on travel ID",
        autocomplete: "off"
      }),
      addField({
        label: "Age",
        name: `passenger-${type}-${index}-age`,
        type: "number",
        placeholder: "Age",
        required: true
      })
    );

    const nameInput = fields.querySelector(`#passenger-${type}-${index}-name`);
    const ageInput = fields.querySelector(`#passenger-${type}-${index}-age`);
    ageInput.min = type === "adult" ? "12" : type === "child" ? "2" : "0";
    ageInput.max = type === "adult" ? "120" : type === "child" ? "11" : "1";
    ageInput.step = "1";

    // Default Adult 1 from logged-in user profile with an option to edit/change
    if (type === "adult" && index === 1) {
      const defaultName = (userProfile.full_name || localStorage.getItem("userName") || "").trim();
      const defaultAge = calculateAgeFromDob(userProfile.date_of_birth);

      if (defaultName) {
        const toggleLabel = document.createElement("label");
        toggleLabel.className = "passenger-self-toggle";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.id = "use-profile-passenger";
        checkbox.checked = true;

        const text = document.createElement("span");
        text.textContent = "Use my profile details (uncheck to change)";

        toggleLabel.append(checkbox, text);
        header.appendChild(toggleLabel);

        const applyProfileDefaults = (useProfile) => {
          if (useProfile) {
            nameInput.value = defaultName;
            nameInput.readOnly = true;
            if (defaultAge) {
              ageInput.value = defaultAge;
              ageInput.readOnly = true;
            } else {
              ageInput.readOnly = false;
            }
          } else {
            nameInput.readOnly = false;
            ageInput.readOnly = false;
            nameInput.focus();
            nameInput.select();
          }
        };

        applyProfileDefaults(true);
        checkbox.addEventListener("change", () => applyProfileDefaults(checkbox.checked));
      }
    }

    const idField = addField({
      label: "ID / document reference (optional)",
      name: `passenger-${type}-${index}-id`,
      placeholder: "Enter if required by your operator",
      required: false,
      autocomplete: "off"
    });

    fields.appendChild(idField);
    block.append(header, fields);
    return block;
  }


  if (passengerList) {
    const groups = [
      { type: "adult", count: adults },
      { type: "child", count: children },
      { type: "infant", count: infants }
    ];

    if (!countsWereProvided && legacyTravellers) {
      groups[0].count = finalPassengerCount;
    }

    for (const group of groups) {
      for (let index = 1; index <= group.count; index++) {
        passengerList.appendChild(createPassengerForm(index, group.type));
      }
    }
  }

  // This is only a displayed estimate, not a backend price quote.
  const convenienceFee = 0;
  const baseFare = price * finalPassengerCount;
  const totalFare = baseFare + convenienceFee;

  setText("fare-base", money(baseFare));
  setText("fare-passengers", String(finalPassengerCount));
  setText("fare-fee", money(convenienceFee));
  setText("fare-total", money(totalFare));

  const form = $("booking-form");
  const reviewSection = $("booking-review");
  const successSection = $("booking-success");
  const reviewDetails = $("review-details");
  const errorBox = $("booking-error");

  function showError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.hidden = false;
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function clearError() {
    if (!errorBox) return;
    errorBox.textContent = "";
    errorBox.hidden = true;
  }

  function addReviewItem(container, label, value) {
    const item = document.createElement("div");
    item.className = "review-detail";

    const labelElement = document.createElement("span");
    labelElement.textContent = label;

    const valueElement = document.createElement("strong");
    valueElement.textContent = value || "Not provided";

    item.append(labelElement, valueElement);
    container.appendChild(item);
  }

  function getPassengerData() {
    return Array.from(
      passengerList?.querySelectorAll(".passenger-block") || []
    ).map((block) => ({
      type: block.querySelector("h3")?.textContent || "Passenger",
      name: block.querySelector('input[name$="-name"]')?.value.trim() || "",
      age: block.querySelector('input[name$="-age"]')?.value || ""
    }));
  }

  function buildReview() {
    if (!reviewDetails) return;

    reviewDetails.replaceChildren();
    const grid = document.createElement("div");
    grid.className = "review-details-grid";

    [
      ["Journey", `${journey.origin || "Origin"} → ${journey.destination || "Destination"}`],
      ["Transport", journey.transport],
      ["Date", displayDate(journey.date)],
      ["Travel class", journey.travelClass || "Not selected"],
      ["Contact", $("contact-name")?.value.trim()],
      ["Email", $("contact-email")?.value.trim()],
      ["Phone", $("contact-phone")?.value.trim()],
      ["Estimated total", money(totalFare)]
    ].forEach(([label, value]) => addReviewItem(grid, label, String(value || "Not provided")));

    getPassengerData().forEach((passenger, index) => {
      addReviewItem(
        grid,
        passenger.type,
        `${passenger.name} · Age ${passenger.age}`
      );
    });

    reviewDetails.appendChild(grid);
  }

  form?.addEventListener("input", (event) => {
  if (event.target instanceof HTMLInputElement) {
    event.target.removeAttribute("aria-invalid");
  }
});

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  clearError();

  form.querySelectorAll("input").forEach((input) => {
    input.setAttribute("aria-invalid", String(!input.checkValidity()));
  });

  if (!form.reportValidity()) {
    showError("Please complete the required contact and passenger fields.");
    return;
  }

  if (!journey.origin || !journey.destination) {
    showError("Journey details are missing. Return to search results and select a journey first.");
    return;
  }

  const passengers = getPassengerData();
  if (passengers.some((passenger) => !passenger.name || passenger.age === "")) {
    showError("Enter each passenger's name and age.");
    return;
  }

  const invalidPassenger = passengers.find((passenger) => {
    const age = Number(passenger.age);
    if (!Number.isInteger(age) || age < 0) return true;
    if (passenger.type.startsWith("Adult")) return age < 12 || age > 120;
    if (passenger.type.startsWith("Child")) return age < 2 || age > 11;
    return age > 1;
  });

  if (invalidPassenger) {
    showError("Please check passenger ages: adults must be 12+, children 2–11, and infants 0–1.");
    return;
  }

  buildReview();
  if (reviewSection) reviewSection.hidden = false;
  if (successSection) successSection.hidden = true;
  reviewSection?.scrollIntoView({ behavior: "smooth", block: "start" });
});

  $("edit-booking")?.addEventListener("click", () => {
    if (reviewSection) reviewSection.hidden = true;
    form?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

    // Restore previously typed values if the user clicked "Back to booking details" from payment.html
  try {
    const existingDraft = JSON.parse(sessionStorage.getItem("yatripath-checkout") || "null");
    if (
      existingDraft &&
      existingDraft.journey?.origin === journey.origin &&
      existingDraft.journey?.destination === journey.destination
    ) {
      if (existingDraft.contact?.name && $("contact-name")) $("contact-name").value = existingDraft.contact.name;
      if (existingDraft.contact?.email && $("contact-email")) $("contact-email").value = existingDraft.contact.email;
      if (existingDraft.contact?.phone && $("contact-phone")) $("contact-phone").value = existingDraft.contact.phone;

      const blocks = Array.from(passengerList?.querySelectorAll(".passenger-block") || []);
      (existingDraft.passengers || []).forEach((p, idx) => {
        const block = blocks[idx];
        if (!block) return;
        const nameEl = block.querySelector('input[name$="-name"]');
        const ageEl = block.querySelector('input[name$="-age"]');
        const idEl = block.querySelector('input[name$="-id"]');
        const selfToggle = block.querySelector("#use-profile-passenger");

        if (selfToggle && p.name && p.name !== (userProfile.full_name || "").trim()) {
          selfToggle.checked = false;
          if (nameEl) nameEl.readOnly = false;
          if (ageEl) ageEl.readOnly = false;
        }
        if (nameEl && p.name) nameEl.value = p.name;
        if (ageEl && p.age !== "") ageEl.value = p.age;
        if (idEl && p.idRef) idEl.value = p.idRef;
      });
    }
  } catch {
    // ignore invalid checkout draft
  }

  $("confirm-booking")?.addEventListener("click", () => {
    const checkoutData = {
      journey,
      contact: {
        name: $("contact-name")?.value.trim() || "",
        email: $("contact-email")?.value.trim() || "",
        phone: $("contact-phone")?.value.trim() || ""
      },
      passengers: Array.from(passengerList?.querySelectorAll(".passenger-block") || []).map((block) => ({
        type: block.querySelector("h3")?.textContent || "Passenger",
        name: block.querySelector('input[name$="-name"]')?.value.trim() || "",
        age: block.querySelector('input[name$="-age"]')?.value || "",
        idRef: block.querySelector('input[name$="-id"]')?.value.trim() || ""
      })),
      fare: {
        unitPrice: price,
        passengers: finalPassengerCount,
        baseFare,
        convenienceFee,
        totalFare
      },
      returnTo: savedJourney.returnTo || "search.html"
    };

    sessionStorage.setItem("yatripath-checkout", JSON.stringify(checkoutData));
    window.location.href = "payment.html";
  });

  $("new-booking")?.addEventListener("click", () => {
    window.location.href = savedJourney.returnTo || "search.html";
  });

})();
