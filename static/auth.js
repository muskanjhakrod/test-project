import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  signOut,
  RecaptchaVerifier,
  signInWithPhoneNumber
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// KEEP YOUR REAL FIREBASE CONFIG VALUES HERE
const firebaseConfig = {
  apiKey: "AIzaSyAR-Q9wbhIvYefipbQdXqm8bzmZrDu2Dow",
  authDomain: "vinayak-collections.firebaseapp.com",
  projectId: "vinayak-collections",
  appId: "1:383512647632:web:4fb2575cbd667dd0120bd5"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let isSignUp = false;
let confirmationResult = null;
let recaptchaVerifier = null;
let isSyncing = false;

const statusMsg = document.getElementById("statusMsg");
const showStatus = (msg, ok = false) => {
  statusMsg.textContent = msg;
  statusMsg.className = ok ? "status-msg ok" : "status-msg";
};

// Send verified Firebase user to Flask backend
async function syncWithFlask(user, customName = "") {
  if (!user || isSyncing) return;
  isSyncing = true;

  try {
    showStatus("Verifying account with server...", true);
    const idToken = await user.getIdToken(true);
    const res = await fetch("/api/session-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, name: customName })
    });
    const data = await res.json();

    if (res.ok) {
      window.location.href = data.redirect;
    } else {
      isSyncing = false;
      await signOut(auth);
      showStatus(data.error || "Could not verify session.");
    }
  } catch (err) {
    isSyncing = false;
    showStatus("Connection Error: " + err.message);
  }
}

// 1. Handle completed Google Redirect if fallback was used
getRedirectResult(auth)
  .then((result) => {
    if (result && result.user) {
      syncWithFlask(result.user);
    }
  })
  .catch((err) => {
    if (err.code !== "auth/popup-closed-by-user") {
      showStatus("Google Redirect Error: " + err.message);
    }
  });

// 2. Google Button: Try Popup first, fallback to Redirect
document.getElementById("googleBtn").addEventListener("click", async () => {
  try {
    showStatus("Opening Google sign-in...", true);
    const result = await signInWithPopup(auth, googleProvider);
    await syncWithFlask(result.user);
  } catch (err) {
    if (err.code === "auth/popup-blocked" || err.code === "auth/cancelled-popup-request") {
      showStatus("Redirecting to Google...", true);
      signInWithRedirect(auth, googleProvider);
    } else if (err.code !== "auth/popup-closed-by-user") {
      showStatus(err.message);
    }
  }
});

// 3. Email & Password Sign-In / Sign-Up with Real Inbox Verification
document.getElementById("emailForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("emailInput").value.trim();
  const password = document.getElementById("passwordInput").value;
  const name = document.getElementById("fullName").value.trim();

  try {
    if (isSignUp) {
      showStatus("Creating your account...", true);
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) await updateProfile(cred.user, { displayName: name });

      // Send verification link to real inbox and sign out until clicked
      await sendEmailVerification(cred.user);
      await signOut(auth);

      showStatus("Verification link sent to " + email + ". Click the link in your inbox, then sign in.", true);
      document.getElementById("toggleModeBtn").click();
      return;
    } else {
      showStatus("Signing in...", true);
      const cred = await signInWithEmailAndPassword(auth, email, password);

      // Refresh user profile to get latest emailVerified status
      await cred.user.reload();
      if (!cred.user.emailVerified) {
        await signOut(auth);
        showStatus("Email not verified yet. Please click the verification link sent to " + email + ".");
        return;
      }

      await syncWithFlask(cred.user, name);
    }
  } catch (err) {
    const map = {
      "auth/invalid-credential": "Account not found or wrong password. Click 'Create an account' below first.",
      "auth/email-already-in-use": "This email already has an account. Switch to Sign In.",
      "auth/weak-password": "Password is too weak. Use at least 6 characters.",
      "auth/too-many-requests": "Too many attempts. Wait 5 minutes or use Google."
    };
    showStatus(map[err.code] || err.message);
  }
});

// 4. Phone Number + SMS OTP
function initRecaptcha() {
  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", { size: "normal" });
    recaptchaVerifier.render();
  }
}

document.getElementById("phoneForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const phoneBtn = document.getElementById("phoneSubmitBtn");

  try {
    if (!confirmationResult) {
      const code = document.getElementById("countryCode").value.trim();
      const num = document.getElementById("phoneInput").value.trim().replace(/\s+/g, "");
      const fullPhone = code + num;

      phoneBtn.disabled = true;
      showStatus("Sending OTP to " + fullPhone + "...", true);

      confirmationResult = await signInWithPhoneNumber(auth, fullPhone, recaptchaVerifier);
      document.getElementById("otpField").hidden = false;
      phoneBtn.textContent = "Verify OTP & Continue";
      phoneBtn.disabled = false;
      showStatus("OTP sent! Enter the 6-digit code.", true);
    } else {
      const otp = document.getElementById("otpInput").value.trim();
      phoneBtn.disabled = true;
      const result = await confirmationResult.confirm(otp);
      await syncWithFlask(result.user);
    }
  } catch (err) {
    phoneBtn.disabled = false;
    showStatus(err.message);
  }
});

// UI Tab & Mode Switches
const tabEmail = document.getElementById("tabEmail");
const tabPhone = document.getElementById("tabPhone");
const emailForm = document.getElementById("emailForm");
const phoneForm = document.getElementById("phoneForm");

tabEmail.onclick = () => {
  tabEmail.classList.add("active");
  tabPhone.classList.remove("active");
  emailForm.hidden = false;
  phoneForm.hidden = true;
  document.getElementById("modeSwitchWrap").hidden = false;
  showStatus("");
};

tabPhone.onclick = () => {
  tabPhone.classList.add("active");
  tabEmail.classList.remove("active");
  phoneForm.hidden = false;
  emailForm.hidden = true;
  document.getElementById("modeSwitchWrap").hidden = true;
  showStatus("");
  initRecaptcha();
};

document.getElementById("toggleModeBtn").onclick = () => {
  isSignUp = !isSignUp;
  document.getElementById("nameField").hidden = !isSignUp;
  document.getElementById("formHeading").textContent = isSignUp ? "Create an account" : "Welcome back";
  document.getElementById("emailSubmitBtn").textContent = isSignUp ? "Create Account" : "Sign In";
  document.getElementById("modePrompt").textContent = isSignUp ? "Already have an account?" : "New to Vinayak Collection?";
  document.getElementById("toggleModeBtn").textContent = isSignUp ? "Sign in" : "Create an account";
  showStatus("");
};