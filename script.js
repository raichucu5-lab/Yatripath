/* =====================================
   SHARED HELPERS
===================================== */

function getTodayDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/* =====================================
   THEME TOGGLE
===================================== */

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


/* =====================================
   MOBILE NAVBAR MENU
===================================== */

const mobileMenuButton = document.querySelector("#mobile-menu-toggle");
const navbar = document.querySelector(".NAVBAR");
const navMenu = document.querySelector("#nav-menu");

function closeMobileMenu() {
    if (!mobileMenuButton || !navbar) return;

    navbar.classList.remove("MOBILE-MENU-OPEN");
    mobileMenuButton.setAttribute("aria-expanded", "false");
    mobileMenuButton.setAttribute("aria-label", "Open navigation menu");

    const icon = mobileMenuButton.querySelector("i");
    if (icon) {
        icon.className = "fa-solid fa-bars";
    }
}

mobileMenuButton?.addEventListener("click", () => {
    if (!navbar) return;

    const isOpen = navbar.classList.toggle("MOBILE-MENU-OPEN");
    mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
    mobileMenuButton.setAttribute(
        "aria-label",
        isOpen ? "Close navigation menu" : "Open navigation menu"
    );

    const icon = mobileMenuButton.querySelector("i");
    if (icon) {
        icon.className = isOpen
            ? "fa-solid fa-xmark"
            : "fa-solid fa-bars";
    }
});

navMenu?.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", closeMobileMenu);
});

window.addEventListener("resize", () => {
    if (window.innerWidth > 608) {
        closeMobileMenu();
    }
});

/* =====================================
   TRAVELLER POPUP & TRAVEL CLASSES
===================================== */

const travellerField = document.querySelector(".TRAVELLER-FIELD");
const travellerTrigger = document.querySelector("#traveller-trigger");
const travellerPopup = document.querySelector("#traveller-popup");
const travellerCloseButton = document.querySelector("#traveller-close");
const travellerSummary = document.querySelector("#traveller-summary");
const travelClassSelect = document.querySelector("#travel-class");
const classHelp = document.querySelector("#class-help");
const applyTravellerButton = document.querySelector("#apply-travellers");
const passengerTotal = document.querySelector("#passenger-total");

const totalTravellersInput = document.querySelector("#travellers");
const adultsInput = document.querySelector("#adults");
const childrenInput = document.querySelector("#children");
const infantsInput = document.querySelector("#infants");

const transportRadios = [
    ...document.querySelectorAll('input[name="transport"]')
];

const classesByTransport = {
    flight: [
        { value: "flight:economy", label: "Economy" },
        { value: "flight:premium-economy", label: "Premium Economy" },
        { value: "flight:business", label: "Business" },
        { value: "flight:first-class", label: "First Class" }
    ],
    train: [
        { value: "train:1A", label: "1A — AC First Class" },
        { value: "train:2A", label: "2A — AC 2 Tier" },
        { value: "train:3A", label: "3A — AC 3 Tier" },
        { value: "train:3E", label: "3E — AC 3 Tier Economy" },
        { value: "train:CC", label: "CC — AC Chair Car" },
        { value: "train:EC", label: "EC — Executive Chair Car" },
        { value: "train:SL", label: "SL — Sleeper" },
        { value: "train:2S", label: "2S — Second Sitting" }
    ],
    bus: [
        { value: "bus:seater", label: "Non-AC Seater" },
        { value: "bus:ac-seater", label: "AC Seater" },
        { value: "bus:sleeper", label: "Non-AC Sleeper" },
        { value: "bus:ac-sleeper", label: "AC Sleeper" },
        { value: "bus:volvo-ac", label: "Volvo AC" },
        { value: "bus:volvo-ac-sleeper", label: "Volvo AC Sleeper" }
    ]
};

const passengerCounts = {
    adults: 1,
    children: 0,
    infants: 0
};

let appliedCounts = { ...passengerCounts };
let appliedClass = "all";

function getSelectedTransport() {
    return document.querySelector('input[name="transport"]:checked')?.value || "all";
}

function getSelectedClassLabel() {
    if (!travelClassSelect) return "All Classes";
    const selectedOption = travelClassSelect.options[travelClassSelect.selectedIndex];
    return selectedOption?.textContent?.trim() || "All Classes";
}

function updatePassengerTotal() {
    const total =
        passengerCounts.adults +
        passengerCounts.children +
        passengerCounts.infants;

    if (passengerTotal) {
        passengerTotal.textContent =
            `${total} passenger${total === 1 ? "" : "s"}`;
    }
}

function updatePassengerButtons() {
    document.querySelectorAll(".COUNT-OPTIONS").forEach(group => {
        const type = group.dataset.passenger;
        const selectedCount = passengerCounts[type];

        group.querySelectorAll("button[data-count]").forEach(button => {
            const isMoreOption = button.dataset.count === "more";
            const isSelected = isMoreOption
                ? selectedCount >= (type === "adults" ? 10 : 7)
                : Number(button.dataset.count) === selectedCount;

            button.classList.toggle("is-selected", isSelected);
            button.setAttribute("aria-pressed", String(isSelected));
        });
    });
}

function syncTravellerSummaryAndInputs() {
    const total =
        appliedCounts.adults +
        appliedCounts.children +
        appliedCounts.infants;

    const parts = [];
    if (appliedCounts.adults > 0) {
        parts.push(`${appliedCounts.adults} Adult${appliedCounts.adults === 1 ? "" : "s"}`);
    }
    if (appliedCounts.children > 0) {
        parts.push(`${appliedCounts.children} Child${appliedCounts.children === 1 ? "" : "ren"}`);
    }
    if (appliedCounts.infants > 0) {
        parts.push(`${appliedCounts.infants} Infant${appliedCounts.infants === 1 ? "" : "s"}`);
    }

    if (travellerSummary) {
        travellerSummary.textContent = `${parts.join(", ")} · ${getSelectedClassLabel()}`;
    }

    if (totalTravellersInput) totalTravellersInput.value = String(total);
    if (adultsInput) adultsInput.value = String(appliedCounts.adults);
    if (childrenInput) childrenInput.value = String(appliedCounts.children);
    if (infantsInput) infantsInput.value = String(appliedCounts.infants);
}

function updateTravelClassOptions(preferredValue = "all") {
    if (!travelClassSelect) return;

    const mode = getSelectedTransport();
    const availableClasses = mode === "all"
        ? Object.values(classesByTransport).flat()
        : (classesByTransport[mode] || []);

    travelClassSelect.replaceChildren();

    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = "All Classes";
    travelClassSelect.appendChild(allOption);

    availableClasses.forEach(item => {
        const option = document.createElement("option");
        option.value = item.value;
        option.textContent = mode === "all"
            ? `${item.label} (${item.value.split(":")[0]})`
            : item.label;
        travelClassSelect.appendChild(option);
    });

    const valueExists = [...travelClassSelect.options].some(
        option => option.value === preferredValue
    );

    travelClassSelect.value = valueExists ? preferredValue : "all";
    appliedClass = travelClassSelect.value;

    if (classHelp) {
        classHelp.textContent = mode === "all"
            ? "Choose All Classes or a specific mode and class."
            : `Choose a ${mode} class or compare all its classes.`;
    }

    syncTravellerSummaryAndInputs();
}

function openTravellerPopup() {
    if (!travellerPopup || !travellerTrigger) return;

    passengerCounts.adults = appliedCounts.adults;
    passengerCounts.children = appliedCounts.children;
    passengerCounts.infants = appliedCounts.infants;
    if (travelClassSelect) travelClassSelect.value = appliedClass;

    updatePassengerButtons();
    updatePassengerTotal();

    travellerPopup.hidden = false;
    travellerField?.classList.add("is-open");
    travellerTrigger.setAttribute("aria-expanded", "true");
}

function closeTravellerPopup({ revert = true } = {}) {
    if (!travellerPopup || !travellerTrigger) return;

    if (revert) {
        passengerCounts.adults = appliedCounts.adults;
        passengerCounts.children = appliedCounts.children;
        passengerCounts.infants = appliedCounts.infants;
        if (travelClassSelect) travelClassSelect.value = appliedClass;
        updatePassengerButtons();
        updatePassengerTotal();
    }

    travellerPopup.hidden = true;
    travellerField?.classList.remove("is-open");
    travellerTrigger.setAttribute("aria-expanded", "false");
}

travellerTrigger?.addEventListener("click", () => {
    if (travellerPopup?.hidden) {
        openTravellerPopup();
    } else {
        closeTravellerPopup();
    }
});


travellerCloseButton?.addEventListener("click", () => {
    closeTravellerPopup();
    travellerTrigger?.focus();
});


transportRadios.forEach(radio => {
    radio.addEventListener("change", () => {
        if (radio.checked) {
            updateTravelClassOptions("all");
        }
    });
});

document.querySelectorAll(".COUNT-OPTIONS").forEach(group => {
    group.addEventListener("click", event => {
        const button = event.target.closest("button[data-count]");
        if (!button) return;

        const type = group.dataset.passenger;
        if (!Object.prototype.hasOwnProperty.call(passengerCounts, type)) return;

        let count;

        if (button.dataset.count === "more") {
            const minimum = type === "adults" ? 10 : 7;
            const answer = prompt(`Enter the number of ${type} (${minimum}–99):`);
            if (answer === null) return;

            if (!/^\d+$/.test(answer.trim())) {
                alert("Please enter a whole number.");
                return;
            }

            count = Number(answer.trim());
            if (count < minimum || count > 99) {
                alert(`Please enter a number from ${minimum} to 99.`);
                return;
            }
        } else {
            count = Number(button.dataset.count);
        }

        if (type === "infants" && count > passengerCounts.adults) {
            alert("The number of infants cannot exceed the number of adults.");
            return;
        }

        if (type === "adults" && count < passengerCounts.infants) {
            alert("Please reduce the infant count before reducing adults.");
            return;
        }

        passengerCounts[type] = count;
        updatePassengerButtons();
        updatePassengerTotal();
    });
});

applyTravellerButton?.addEventListener("click", () => {
    appliedCounts = { ...passengerCounts };
    appliedClass = travelClassSelect?.value || "all";
    syncTravellerSummaryAndInputs();
    closeTravellerPopup({ revert: false });
});

document.addEventListener("click", event => {
    if (!travellerPopup || travellerPopup.hidden) return;

    const clickedTrigger = travellerTrigger?.contains(event.target);
    const clickedPopup = travellerPopup.contains(event.target);

    if (!clickedTrigger && !clickedPopup) {
        closeTravellerPopup();
    }
});

/* =====================================
   RESTORE SEARCH PARAMS (EDIT SEARCH)
===================================== */

const incomingParams = new URLSearchParams(window.location.search);

if (incomingParams.has("transport")) {
    const incomingTransport = incomingParams.get("transport");
    const matchingRadio = transportRadios.find(
        radio => radio.value === incomingTransport
    );
    if (matchingRadio) {
        matchingRadio.checked = true;
    }
}

const parsedAdults = Math.max(1, Number(incomingParams.get("adults")) || 1);
const parsedChildren = Math.max(0, Number(incomingParams.get("children")) || 0);
const parsedInfants = Math.min(
    parsedAdults,
    Math.max(0, Number(incomingParams.get("infants")) || 0)
);

passengerCounts.adults = parsedAdults;
passengerCounts.children = parsedChildren;
passengerCounts.infants = parsedInfants;
appliedCounts = { ...passengerCounts };

updateTravelClassOptions(incomingParams.get("travelClass") || "all");
updatePassengerButtons();
updatePassengerTotal();

const originInput = document.querySelector("#origin");
const destinationInput = document.querySelector("#destination");
const dateDepartureInput = document.querySelector("#departure");
const dateReturnInput = document.querySelector("#return-date");

if (originInput && incomingParams.has("origin")) {
    originInput.value = incomingParams.get("origin");
}
if (destinationInput && incomingParams.has("destination")) {
    destinationInput.value = incomingParams.get("destination");
}
if (dateDepartureInput && incomingParams.has("departure")) {
    dateDepartureInput.value = incomingParams.get("departure");
}
if (dateReturnInput && incomingParams.has("returnDate")) {
    dateReturnInput.value = incomingParams.get("returnDate");
}

/* =====================================
   SWAP LOCATIONS & SEARCH SUBMIT
===================================== */

const swapButton = document.querySelector("#swap-locations");

swapButton?.addEventListener("click", () => {
    if (!originInput || !destinationInput) return;

    const previousOrigin = originInput.value;
    originInput.value = destinationInput.value;
    destinationInput.value = previousOrigin;

    originInput.dispatchEvent(new Event("input", { bubbles: true }));
    destinationInput.dispatchEvent(new Event("input", { bubbles: true }));
    originInput.dispatchEvent(new Event("change", { bubbles: true }));
    destinationInput.dispatchEvent(new Event("change", { bubbles: true }));
});

const journeyForm = document.querySelector("#journey-search");

journeyForm?.addEventListener("submit", event => {
    event.preventDefault();

    const origin = originInput?.value.trim() || "";
    const destination = destinationInput?.value.trim() || "";
    const departureDate = dateDepartureInput?.value || "";
    const returnDate = dateReturnInput?.value || "";

    if (!origin) {
        alert("Please enter your starting city.");
        originInput?.focus();
        return;
    }

    if (!destination) {
        alert("Please enter your destination.");
        destinationInput?.focus();
        return;
    }

    if (origin.localeCompare(destination, undefined, { sensitivity: "base" }) === 0) {
        alert("Your destination must be different from your starting city.");
        destinationInput?.focus();
        return;
    }

    if (!departureDate) {
        alert("Please select your departure date.");
        dateDepartureInput?.focus();
        return;
    }

    if (returnDate && returnDate < departureDate) {
        alert("Return date cannot be earlier than your departure date.");
        dateReturnInput?.focus();
        return;
    }

    const params = new URLSearchParams({
        origin,
        destination,
        departure: departureDate,
        returnDate,
        travellers: totalTravellersInput?.value || "1",
        adults: adultsInput?.value || "1",
        children: childrenInput?.value || "0",
        infants: infantsInput?.value || "0",
        transport: getSelectedTransport(),
        travelClass: travelClassSelect?.value || "all"
    });

    window.location.href = `search.html?${params.toString()}`;
});

/* =====================================
   DEPARTURE & RETURN DATE VALIDATION
===================================== */

function updateDateLimits() {
    const today = getTodayDate();

    if (dateDepartureInput) {
        dateDepartureInput.min = today;
    }

    if (dateReturnInput) {
        dateReturnInput.min = dateDepartureInput?.value || today;

        if (dateReturnInput.value && dateReturnInput.value < dateReturnInput.min) {
            dateReturnInput.value = "";
        }
    }
}

updateDateLimits();
dateDepartureInput?.addEventListener("change", updateDateLimits);

/* =====================================
   AUTHENTICATION & PROFILE VIEWS
===================================== */

const authView = document.getElementById("auth-view");
const backHome = document.getElementById("back-home");
const loginTab = document.getElementById("login-tab");
const signupTab = document.getElementById("signup-tab");
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const authHeading = document.getElementById("auth-heading");
const authSubtitle = document.getElementById("auth-subtitle");
const authMessage = document.getElementById("auth-message");

const signupButton = document.querySelector(".SIGNUP-BTN");
const loginButton = document.querySelector(".LOGIN-BTN");

const signupPassword = document.getElementById("signup-password");
const signupDob = document.getElementById("signup-dob");
const passwordRulesBox = document.getElementById("password-rules");

const userNav = document.getElementById("user-nav");
const userGreeting = document.getElementById("user-greeting");
const profileMenuToggle = document.getElementById("profile-menu-toggle");
const profileDropdown = document.getElementById("profile-dropdown");
const editProfileButton = document.getElementById("edit-profile-btn");
const logoutButton = document.getElementById("logout-btn");

const profileView = document.getElementById("profile-view");
const profileForm = document.getElementById("profile-form");
const profileAvatar = document.getElementById("profile-avatar");
const profileMessage = document.getElementById("profile-message");
const profileFullName = document.getElementById("profile-full-name");
const profileEmailInput = document.getElementById("profile-email-input");
const profilePhoneInput = document.getElementById("profile-phone-input");
const profileDobInput = document.getElementById("profile-dob-input");
const profileBackHome = document.getElementById("profile-back-home");
const profileCancelButton = document.getElementById("profile-cancel-btn");
const profileLogoutButton = document.getElementById("profile-logout-btn");
const footerProfileLink = document.getElementById("footer-profile");

const homeHeader = document.querySelector("header");
const homeMain = document.querySelector("main");

let authTransitionTimer = null;

function getStoredProfile() {
    try {
        return JSON.parse(localStorage.getItem("userProfile") || "{}");
    } catch {
        return {};
    }
}

function isLoggedIn() {
    const profile = getStoredProfile();
    const savedName = profile.full_name || localStorage.getItem("userName") || "";
    const token = localStorage.getItem("token");
    return Boolean(token && token !== "undefined" && savedName);
}

function populateProfileForm(profile = getStoredProfile()) {
    const fullName = profile.full_name || localStorage.getItem("userName") || "";

    if (profileFullName) profileFullName.value = fullName;
    if (profileEmailInput) profileEmailInput.value = profile.email || "";
    if (profilePhoneInput) profilePhoneInput.value = profile.phone || "";
    if (profileDobInput) profileDobInput.value = profile.date_of_birth || "";
    if (profileAvatar) {
        profileAvatar.textContent = (fullName.trim()[0] || "Y").toUpperCase();
    }
    if (profileMessage) profileMessage.textContent = "";
}

function updateNavbar() {
    const profile = getStoredProfile();
    const savedName = profile.full_name || localStorage.getItem("userName") || "";
    const loggedIn = isLoggedIn();

    if (signupButton) signupButton.hidden = loggedIn;
    if (loginButton) loginButton.hidden = loggedIn;
    if (userNav) userNav.hidden = !loggedIn;

    if (loggedIn && userGreeting) {
        const firstName = savedName.trim().split(/\s+/)[0];
        userGreeting.textContent = `Hi, ${firstName || "Traveller"}`;
        populateProfileForm(profile);
    }
}

function setAuthMode(mode) {
    const isLogin = mode === "login";

    if (loginForm) loginForm.hidden = !isLogin;
    if (signupForm) signupForm.hidden = isLogin;

    loginTab?.classList.toggle("ACTIVE", isLogin);
    signupTab?.classList.toggle("ACTIVE", !isLogin);

    if (authHeading) {
        authHeading.textContent = isLogin
            ? "Welcome back!"
            : "Join Us Today!";
    }

    if (authSubtitle) {
        authSubtitle.textContent = isLogin
            ? "Sign in to continue your journey."
            : "Create your account and plan your next adventure.";
    }

    if (authMessage) authMessage.textContent = "";
}

function closeProfileDropdown() {
    if (!profileDropdown || !profileMenuToggle) return;

    profileDropdown.hidden = true;
    profileMenuToggle.setAttribute("aria-expanded", "false");
    profileMenuToggle.setAttribute("aria-label", "Open profile menu");
}


profileMenuToggle?.addEventListener("click", () => {
    if (!profileDropdown) return;

    const isOpening = profileDropdown.hidden;
    profileDropdown.hidden = !isOpening;

    profileMenuToggle.setAttribute("aria-expanded", String(isOpening));
    profileMenuToggle.setAttribute(
        "aria-label",
        isOpening ? "Close profile menu" : "Open profile menu"
    );
});


function showAuthPage(mode = "login") {
    if (!authView) return;

    clearTimeout(authTransitionTimer);
    setAuthMode(mode);
    closeProfileDropdown();

    if (profileView) profileView.hidden = true;

    const targetHash = mode === "signup" ? "#signup" : "#login";
    if (window.location.hash !== targetHash) {
        history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search + targetHash
        );
    }

    if (!authView.hidden) return;

    homeHeader?.classList.add("PAGE-EXIT");
    homeMain?.classList.add("PAGE-EXIT");

    authTransitionTimer = setTimeout(() => {
        homeHeader?.setAttribute("hidden", "");
        homeMain?.setAttribute("hidden", "");

        homeHeader?.classList.remove("PAGE-EXIT");
        homeMain?.classList.remove("PAGE-EXIT");

        authView.hidden = false;
        authView.classList.add("PAGE-ENTER");

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                authView.classList.remove("PAGE-ENTER");
            });
        });

        window.scrollTo({ top: 0, behavior: "auto" });
    }, 220);
}

function hideAuthPage({ restoreHome = true, immediate = false } = {}) {
    if (!authView) return;

    clearTimeout(authTransitionTimer);

    const finishHide = () => {
        authView.hidden = true;
        authView.classList.remove("PAGE-EXIT");

        if (restoreHome) {
            homeHeader?.removeAttribute("hidden");
            homeMain?.removeAttribute("hidden");

            if (!immediate) {
                homeHeader?.classList.add("PAGE-ENTER");
                homeMain?.classList.add("PAGE-ENTER");

                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        homeHeader?.classList.remove("PAGE-ENTER");
                        homeMain?.classList.remove("PAGE-ENTER");
                    });
                });
            }
        }

        if (authMessage) authMessage.textContent = "";
        if (restoreHome) window.scrollTo({ top: 0, behavior: "auto" });
    };

    if (
        restoreHome &&
        (window.location.hash === "#login" || window.location.hash === "#signup")
    ) {
        history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
        );
    }

    if (authView.hidden || immediate) {
        finishHide();
        return;
    }

    authView.classList.add("PAGE-EXIT");
    authTransitionTimer = setTimeout(finishHide, 220);
}

function showProfilePage() {
    if (!isLoggedIn()) {
        showAuthPage("login");
        return;
    }

    closeProfileDropdown();
    hideAuthPage({ restoreHome: false, immediate: true });

    homeHeader?.removeAttribute("hidden");
    if (homeMain) homeMain.hidden = true;
    if (profileView) profileView.hidden = false;

    populateProfileForm();

    history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search + "#profile"
    );

    window.scrollTo({ top: 0, behavior: "auto" });
}

function hideProfilePage() {
    if (profileView) profileView.hidden = true;
    homeHeader?.removeAttribute("hidden");
    if (homeMain) homeMain.hidden = false;

    if (window.location.hash === "#profile") {
        history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
        );
    }
}

function clearLocalSession() {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    localStorage.removeItem("userProfile");

    closeProfileDropdown();
    hideProfilePage();
    updateNavbar();
}

loginTab?.addEventListener("click", () => setAuthMode("login"));
signupTab?.addEventListener("click", () => setAuthMode("signup"));

backHome?.addEventListener("click", event => {
    event.preventDefault();

    sessionStorage.removeItem("yatripath-auth-redirect");

    try {
        const pending = JSON.parse(
            sessionStorage.getItem("selectedJourney") ||
            sessionStorage.getItem("yatripath-pending-booking") ||
            "{}"
        );
        if (pending.returnTo) {
            window.location.href = pending.returnTo;
            return;
        }
    } catch {
        // ignore storage parse error
    }

    if (document.referrer.includes("search.html")) {
        window.location.href = document.referrer;
    } else {
        hideAuthPage();
    }
});


loginButton?.addEventListener("click", event => {
    event.preventDefault();

    if (isLoggedIn()) {
        clearLocalSession();
        hideAuthPage();
        return;
    }

    showAuthPage("login");
});

signupButton?.addEventListener("click", event => {
    event.preventDefault();
    if (isLoggedIn()) return;
    showAuthPage("signup");
});

document.querySelectorAll(".AUTH-TOGGLE").forEach(button => {
    button.addEventListener("click", () => {
        const field = document.getElementById(button.dataset.password);
        if (!field) return;

        const showing = field.type === "text";
        field.type = showing ? "password" : "text";

        button.innerHTML = showing
            ? '<i class="fa-regular fa-eye" aria-hidden="true"></i>'
            : '<i class="fa-regular fa-eye-slash" aria-hidden="true"></i>';

        button.setAttribute("aria-pressed", String(!showing));
        button.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    });
});

/* =====================================
   PASSWORD RULES & DOB LIMIT
===================================== */

const passwordRules = [
    { id: "rule-length", test: v => v.length >= 8, label: "At least 8 characters" },
    { id: "rule-upper", test: v => /[A-Z]/.test(v), label: "One uppercase letter (A–Z)" },
    { id: "rule-lower", test: v => /[a-z]/.test(v), label: "One lowercase letter (a–z)" },
    { id: "rule-number", test: v => /[0-9]/.test(v), label: "One number (0–9)" },
    { id: "rule-special", test: v => /[^A-Za-z0-9]/.test(v), label: "One special character (!@#$...)" }
];

function checkPassword(value) {
    let allValid = true;

    passwordRules.forEach(rule => {
        const element = document.getElementById(rule.id);
        const passed = rule.test(value);

        if (element) {
            element.classList.toggle("PASS", passed);
            element.textContent = `${passed ? "✓" : "○"} ${rule.label}`;
        }

        if (!passed) allValid = false;
    });

    return allValid;
}

signupPassword?.addEventListener("input", () => {
    const hasTyped = signupPassword.value.length > 0;
    if (passwordRulesBox) passwordRulesBox.hidden = !hasTyped;

    if (hasTyped) {
        checkPassword(signupPassword.value);
    } else {
        passwordRules.forEach(rule => {
            const element = document.getElementById(rule.id);
            if (element) {
                element.classList.remove("PASS");
                element.textContent = `○ ${rule.label}`;
            }
        });
    }
});

const todayString = getTodayDate();
if (signupDob) signupDob.max = todayString;
if (profileDobInput) profileDobInput.max = todayString;

document.querySelectorAll("[data-otp]").forEach(button => {
    button.addEventListener("click", () => {
        const type = button.dataset.otp;

        if (type === "email") {
            const email = document.getElementById("signup-email");
            if (email && !email.checkValidity()) {
                email.reportValidity();
                return;
            }
        }

        if (type === "phone") {
            const phone = document.getElementById("signup-phone");
            if (phone && (!phone.value.trim() || !phone.checkValidity())) {
                phone.reportValidity();
                return;
            }
        }

        if (authMessage) {
            authMessage.textContent =
                `The ${type} OTP service is not connected yet. ` +
                "We'll enable code delivery after integrating the authentication backend.";
        }
    });
});

// Login submission.

loginForm?.addEventListener("submit", async event => {
    event.preventDefault();

    try {
        if (typeof api !== "function") {
            throw new Error("API client is not loaded.");
        }

        if (authMessage) authMessage.textContent = "Signing in...";

        const data = await api("/auth/login", {
            method: "POST",
            body: {
                email: document.getElementById("login-email")?.value.trim() || "",
                password: document.getElementById("login-password")?.value || ""
            }
        });

        const token = data?.access_token || data?.token;

        if (!token) {
            throw new Error("No authentication token was returned.");
        }

        localStorage.setItem("token", token);

        let profile;
        try {
            profile = await api("/auth/me");
        } catch {
            profile = data?.user || data;
        }

        const fullName = (
            profile?.full_name ||
            profile?.name ||
            data?.full_name ||
            data?.user?.full_name ||
            "User"
        ).trim();

        const userProfile = {
            ...getStoredProfile(),
            ...profile,
            full_name: fullName,
            email: profile?.email ||
                data?.user?.email ||
                document.getElementById("login-email")?.value.trim() ||
                ""
        };

        localStorage.setItem("userProfile", JSON.stringify(userProfile));
        localStorage.setItem("userName", fullName.split(/\s+/)[0]);

        updateNavbar();

        if (authMessage) authMessage.textContent = "";
        const redirectTarget = sessionStorage.getItem("yatripath-auth-redirect");
        if (redirectTarget) {
            sessionStorage.removeItem("yatripath-auth-redirect");
            window.location.href = redirectTarget;
            return;
        }
        hideAuthPage();
    } catch (err) {
        if (authMessage) {
            authMessage.textContent = err.message || "Login failed.";
        }
    }
});


// Signup submission — automatically signs the user in and opens their profile (or pending booking).
signupForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!signupPassword || !checkPassword(signupPassword.value)) {
        if (authMessage) authMessage.textContent = "Please meet all five password requirements.";
        signupPassword?.focus();
        return;
    }

    if (signupDob?.value && signupDob.value > todayString) {
        if (authMessage) authMessage.textContent = "Date of birth cannot be in the future.";
        signupDob.focus();
        return;
    }

    const fullName = document.getElementById("signup-name")?.value.trim() || "";
    const email = document.getElementById("signup-email")?.value.trim() || "";
    const password = signupPassword.value;
    const dob = signupDob?.value || "";
    const phone = document.getElementById("signup-phone")?.value.trim() || "";

    try {
        if (typeof api !== "function") {
            throw new Error("API client is not loaded.");
        }

        if (authMessage) authMessage.textContent = "Creating your account...";

        const registerData = await api("/auth/register", {
            method: "POST",
            body: {
                full_name: fullName,
                email,
                password,
                date_of_birth: dob || null,
                phone: phone || null
            }
        });

        let token = registerData?.access_token || registerData?.token;

        // If /auth/register doesn't return a token, log in automatically behind the scenes
        if (!token) {
            const loginData = await api("/auth/login", {
                method: "POST",
                body: { email, password }
            });
            token = loginData?.access_token || loginData?.token;
        }

        if (!token) {
            throw new Error("Account created, but automatic sign-in failed. Please log in.");
        }

        localStorage.setItem("token", token);

        let profile = {};
        try {
            profile = await api("/auth/me");
        } catch {
            profile = registerData?.user || {};
        }

        const resolvedName = (profile?.full_name || fullName || "User").trim();
        const userProfile = {
            ...profile,
            full_name: resolvedName,
            email: profile?.email || email,
            phone: profile?.phone || phone,
            date_of_birth: profile?.date_of_birth || dob
        };

        localStorage.setItem("userProfile", JSON.stringify(userProfile));
        localStorage.setItem("userName", resolvedName.split(/\s+/)[0]);

        signupForm.reset();
        if (passwordRulesBox) passwordRulesBox.hidden = true;
        updateNavbar();

        if (authMessage) authMessage.textContent = "";

        const redirectTarget = sessionStorage.getItem("yatripath-auth-redirect");
        if (redirectTarget) {
            sessionStorage.removeItem("yatripath-auth-redirect");
            window.location.href = redirectTarget;
            return;
        }

        showProfilePage();
    } catch (err) {
        if (authMessage) {
            authMessage.textContent = err.message || "Could not create account.";
        }
    }
});

document.addEventListener("click", event => {
    if (userNav && !userNav.contains(event.target)) {
        closeProfileDropdown();
    }
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    closeMobileMenu();
    closeProfileDropdown();

    if (travellerPopup && !travellerPopup.hidden) {
        closeTravellerPopup();
        travellerTrigger?.focus();
    }
});

editProfileButton?.addEventListener("click", showProfilePage);

footerProfileLink?.addEventListener("click", event => {
    event.preventDefault();
    showProfilePage();
});

profileBackHome?.addEventListener("click", event => {
    event.preventDefault();
    hideProfilePage();
});

profileCancelButton?.addEventListener("click", () => {
    populateProfileForm();
    hideProfilePage();
});

logoutButton?.addEventListener("click", clearLocalSession);
profileLogoutButton?.addEventListener("click", clearLocalSession);

profileForm?.addEventListener("submit", event => {
    event.preventDefault();

    const fullName = profileFullName?.value.trim() || "";
    if (!fullName) {
        if (profileMessage) profileMessage.textContent = "Please enter your full name.";
        profileFullName?.focus();
        return;
    }

    const updatedProfile = {
        ...getStoredProfile(),
        full_name: fullName,
        email: profileEmailInput?.value.trim() || "",
        phone: profilePhoneInput?.value.trim() || "",
        date_of_birth: profileDobInput?.value || ""
    };

    localStorage.setItem("userProfile", JSON.stringify(updatedProfile));
    localStorage.setItem("userName", fullName.split(/\s+/)[0]);

    updateNavbar();

    if (profileMessage) {
        profileMessage.textContent = "Your changes have been saved in this browser.";
    }
});

/* =====================================
   URL STATE RESTORE & CITY SUGGESTIONS
===================================== */

function restorePageFromURL() {
    const hash = window.location.hash.toLowerCase();

    if (hash === "#login") {
        showAuthPage("login");
    } else if (hash === "#signup") {
        showAuthPage("signup");
    } else if (hash === "#profile") {
        showProfilePage();
    } else {
        hideProfilePage();
        hideAuthPage({ restoreHome: true, immediate: true });
    }
}

updateNavbar();
restorePageFromURL();
window.addEventListener("hashchange", restorePageFromURL);

async function loadCities() {
    const datalist = document.getElementById("city-suggestions");
    if (!datalist || typeof api !== "function") return;

    try {
        const stations = await api("/stations");
        if (!Array.isArray(stations) || stations.length === 0) return;

        const cities = [...new Set(stations.map(s => s.city).filter(Boolean))];
        if (cities.length === 0) return;

        datalist.replaceChildren(
            ...cities.map(city => {
                const option = document.createElement("option");
                option.value = city;
                return option;
            })
        );
    } catch (err) {
        console.error("Could not load cities:", err.message);
    }
}

loadCities();
