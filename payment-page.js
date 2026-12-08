(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // ---------- THEME ----------
  const savedTheme = localStorage.getItem("travelleon-theme");
  const initialTheme = savedTheme === "dark" ? "dark" : "light";
  const themeButton = $("theme-toggle");
  const themeIcon = themeButton?.querySelector("i");

  document.documentElement.dataset.theme = initialTheme;
  if (themeIcon) {
    themeIcon.className = initialTheme === "dark" ? "fa-regular fa-sun" : "fa-regular fa-moon";
  }

  themeButton?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("travelleon-theme", next);
    if (themeIcon) {
      themeIcon.className = next === "dark" ? "fa-regular fa-sun" : "fa-regular fa-moon";
    }
  });

  // ---------- AUTH GUARD & NAVBAR ----------
  function getStoredProfile() {
    try {
      return JSON.parse(localStorage.getItem("userProfile") || "{}");
    } catch {
      return {};
    }
  }

  const userProfile = getStoredProfile();
  const token = localStorage.getItem("token");
  const userName = userProfile.full_name || localStorage.getItem("userName") || "";

  if (!token || token === "undefined" || !userName) {
    sessionStorage.setItem("yatripath-auth-redirect", "payment.html");
    window.location.href = "index.html#login";
    return;
  }

  const userNav = $("user-nav");
  const profileToggle = $("profile-menu-toggle");
  const profileDropdown = $("profile-dropdown");
  const mobileMenuToggle = $("mobile-menu-toggle");
  const navbar = document.querySelector(".NAVBAR");

  if (userNav) userNav.hidden = false;
  if ($("user-greeting")) {
    $("user-greeting").textContent = `Hi, ${userName.trim().split(/\s+/)[0]}`;
  }

  function closeMenus() {
    if (profileDropdown && profileToggle) {
      profileDropdown.hidden = true;
      profileToggle.setAttribute("aria-expanded", "false");
    }
    if (navbar && mobileMenuToggle) {
      navbar.classList.remove("MOBILE-MENU-OPEN");
      mobileMenuToggle.setAttribute("aria-expanded", "false");
      const icon = mobileMenuToggle.querySelector("i");
      if (icon) icon.className = "fa-solid fa-bars";
    }
  }

  profileToggle?.addEventListener("click", () => {
    if (!profileDropdown) return;
    const opening = profileDropdown.hidden;
    profileDropdown.hidden = !opening;
    profileToggle.setAttribute("aria-expanded", String(opening));
  });

  mobileMenuToggle?.addEventListener("click", () => {
    if (!navbar) return;
    const isOpen = navbar.classList.toggle("MOBILE-MENU-OPEN");
    mobileMenuToggle.setAttribute("aria-expanded", String(isOpen));
    const icon = mobileMenuToggle.querySelector("i");
    if (icon) icon.className = isOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars";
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

  document.addEventListener("click", (e) => {
    if (userNav && !userNav.contains(e.target) && profileDropdown) {
      profileDropdown.hidden = true;
      profileToggle?.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenus();
  });

  // ---------- LOAD CHECKOUT DATA ----------
  let checkout = null;
  try {
    checkout = JSON.parse(sessionStorage.getItem("yatripath-checkout") || "null");
  } catch {
    checkout = null;
  }

  if (!checkout || !checkout.journey?.origin || !checkout.journey?.destination) {
    if ($("payment-layout")) $("payment-layout").hidden = true;
    if ($("payment-missing")) $("payment-missing").hidden = false;
    return;
  }

  const money = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(value) || 0);

  const { journey, contact, passengers = [], fare = {} } = checkout;

  $("pay-route").textContent = `${journey.origin} → ${journey.destination}`;
  $("pay-meta").textContent = [
    journey.transport,
    journey.date || "Date not set",
    journey.travelClass || "Standard"
  ].join(" · ");
  $("pay-passengers-list").textContent = passengers
    .map((p) => `${p.name} (${p.age})`)
    .join(", ");

  $("pay-base").textContent = money(fare.baseFare);
  $("pay-count").textContent = String(fare.passengers || passengers.length || 1);
  $("pay-fee").textContent = money(fare.convenienceFee);
  $("pay-total").textContent = money(fare.totalFare);
  $("pay-btn-amount").textContent = money(fare.totalFare);

  if ($("card-name") && contact?.name) {
    $("card-name").value = contact.name;
  }

  // ---------- PAYMENT METHOD TABS ----------
  let activeMethod = "upi";
  const tabs = [...document.querySelectorAll(".payment-tab")];
  const panels = [...document.querySelectorAll(".payment-panel")];
  const errorBox = $("payment-error");

  function clearError() {
    if (!errorBox) return;
    errorBox.textContent = "";
    errorBox.hidden = true;
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeMethod = tab.dataset.method;
      clearError();
      tabs.forEach((t) => {
        const selected = t === tab;
        t.classList.toggle("is-active", selected);
        t.setAttribute("aria-selected", String(selected));
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.panel !== activeMethod;
      });
    });
  });

  // Quick UPI suffix chips
  document.querySelectorAll(".upi-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const upiInput = $("upi-id");
      if (!upiInput) return;
      const base = (upiInput.value.split("@")[0] || contact?.email?.split("@")[0] || "traveller").trim();
      upiInput.value = `${base}${chip.dataset.upiSuffix}`;
      upiInput.focus();
    });
  });

  // Card number & expiry auto-formatting
  $("card-number")?.addEventListener("input", (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
    e.target.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  });

  $("card-expiry")?.addEventListener("input", (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
    e.target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  });

  // ---------- SUBMIT PAYMENT ----------
  const payForm = $("payment-form");
  const payBtn = $("pay-now-btn");

  payForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    clearError();

    let methodSummary = "";

    if (activeMethod === "upi") {
      const upi = $("upi-id")?.value.trim() || "";
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upi)) {
        showError("Enter a valid UPI ID (for example, name@upi).");
        $("upi-id")?.focus();
        return;
      }
      methodSummary = `UPI (${upi})`;
    } else if (activeMethod === "card") {
      const digits = ($("card-number")?.value || "").replace(/\D/g, "");
      const holder = $("card-name")?.value.trim() || "";
      const expiry = $("card-expiry")?.value.trim() || "";
      const cvv = ($("card-cvv")?.value || "").trim();

      if (digits.length !== 16) {
        showError("Enter a valid 16-digit card number.");
        $("card-number")?.focus();
        return;
      }
      if (!holder) {
        showError("Enter the name on the card.");
        $("card-name")?.focus();
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
        showError("Enter a valid expiry date in MM/YY format.");
        $("card-expiry")?.focus();
        return;
      }
      if (!/^\d{3,4}$/.test(cvv)) {
        showError("Enter a valid 3- or 4-digit CVV.");
        $("card-cvv")?.focus();
        return;
      }
      methodSummary = `Card ending •••• ${digits.slice(-4)}`;
    } else {
      const bank = $("bank-select")?.value || "";
      if (!bank) {
        showError("Please select a bank to continue.");
        $("bank-select")?.focus();
        return;
      }
      methodSummary = `Net Banking (${bank})`;
    }

    if (payBtn) {
      payBtn.disabled = true;
      payBtn.textContent = "Processing payment...";
    }

    setTimeout(() => {
      const pnr = "YTP-" + Math.random().toString(36).slice(2, 8).toUpperCase();
      $("confirmed-pnr").textContent = pnr;

      const summaryContainer = $("confirmed-summary");
      summaryContainer.replaceChildren();

      const rows = [
        ["Route", `${journey.origin} → ${journey.destination}`],
        ["Mode & Class", `${journey.transport} · ${journey.travelClass || "Standard"}`],
        ["Date", journey.date || "Not selected"],
        ["Payment Method", methodSummary],
        ["Amount Paid", money(fare.totalFare)],
        ["Contact", `${contact?.name || ""} (${contact?.email || ""})`]
      ];

      passengers.forEach((p) => {
        rows.push([p.type, `${p.name} · Age ${p.age}`]);
      });

      rows.forEach(([label, value]) => {
        const item = document.createElement("div");
        item.className = "review-detail";
        const span = document.createElement("span");
        span.textContent = label;
        const strong = document.createElement("strong");
        strong.textContent = value;
        item.append(span, strong);
        summaryContainer.appendChild(item);
      });

      if ($("payment-layout")) $("payment-layout").hidden = true;
      if ($("payment-back-link")) $("payment-back-link").hidden = true;
      if ($("payment-success")) $("payment-success").hidden = false;

      sessionStorage.removeItem("yatripath-checkout");
      $("payment-success")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 600);
  });

  $("print-ticket-btn")?.addEventListener("click", () => window.print());
  $("back-to-search-btn")?.addEventListener("click", () => {
    window.location.href = checkout.returnTo || "search.html";
  });
})();
