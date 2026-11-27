# Vinayak Collection — Multi-Provider Authentication System

A full-stack authentication and user session system built with **Python Flask**, **Firebase Authentication**, and **MongoDB Atlas** for the **Vinayak Collection** storefront.

---

## What Works & Current Limitations

### Working Features
* **Google OAuth 2.0 Sign-In:** One-click sign-in via Google account picker (`signInWithPopup` with `signInWithRedirect` fallback), automatically syncing the user's real Google display name and email to MongoDB.
* **Email & Password Sign-Up / Sign-In:**
  * Creates accounts via Firebase Auth and dispatches a real **email verification link** (`sendEmailVerification`) to the user's inbox.
  * Blocks unverified accounts at both the frontend (`emailVerified` check) and the Flask backend (`email_verified` token claim check in `/api/session-login`) so fake or unverified emails cannot access protected sessions.
* **Phone Number + OTP Flow (Test Mode):** Full UI and Firebase SDK integration supporting `+91` country code, visible reCAPTCHA verification, and 6-digit OTP verification using Firebase Console test numbers.
* **Backend Token Verification & Persistence:** Flask verifies every Firebase ID token server-side using the `firebase-admin` SDK, creates an HTTP session cookie, and stores/updates user records (`firebase_uid`, `name`, `email`, `phone`, `provider`, `wishlist`, `cart`, `last_login`) in MongoDB Atlas.
* **Dual-Layer Logout:** Signing out clears both the browser's Firebase IndexedDB session (`signOut(auth)`) and the Flask server session (`/logout`).

### Known Limitation (SMS OTP Billing Restriction)
* **Live Carrier SMS OTP:** Real SMS delivery to arbitrary mobile numbers is disabled by default on Firebase's free **Spark** plan (`auth/billing-not-enabled`). On the free tier, Phone OTP works exclusively with **pre-configured test phone numbers** in the Firebase Console (which accept a fixed verification code without dispatching a carrier SMS).
* **How to Enable Live SMS:** Upgrading the Firebase project from **Spark** to the pay-as-you-go **Blaze** plan immediately enables real SMS OTP delivery to `+91` and international numbers without any code changes.

---

## Tech Stack

* **Backend:** Python, Flask, `firebase-admin`, PyMongo, `python-dotenv`
* **Frontend:** Vanilla HTML5, CSS3, ES6 JavaScript (Firebase JS SDK v10)
* **Authentication:** Firebase Authentication (Google, Email/Password, Phone)
* **Database:** MongoDB Atlas (`vinayak_collection` database, `users` collection)

---

## Project Structure

```text
vinayak-website/
├── app.py                  # Flask server, Firebase Admin token verification & MongoDB sync
├── requirements.txt        # Python dependencies
├── .gitignore              # Excludes .env, serviceAccountKey.json, and .venv/
├── templates/
│   ├── index.html          # Main storefront page (displays authenticated user state)
│   └── auth.html           # Sign-In / Sign-Up UI (Google, Email, Phone OTP)
└── static/
    ├── style.css           # Storefront styling
    ├── auth.css            # Authentication card styling
    ├── script.js           # Storefront interactivity
    └── auth.js             # Firebase client SDK logic & Flask session bridge

```
## Setup & Local Installation

git clone [https://github.com/muskanjhakrod/test-project.git](https://github.com/muskanjhakrod/test-project.git)
cd test-project
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

## Configure firebase
Create a project in the Firebase Console.

Go to Authentication → Sign-in method and enable Google, Email/Password, and Phone.

Under Authentication → Settings → Authorized domains, ensure localhost and 127.0.0.1 are listed.

Under Authentication → Settings → SMS region policy, allow India (+91), and add a test number under Phone → Phone numbers for testing (e.g., +91 0000000000 with code 123456).

Copy your Web App firebaseConfig from Project settings → General and paste it into static/auth.js.

Generate a private key JSON from Project settings → Service accounts → Generate new private key, rename it to serviceAccountKey.json, and place it in the project root folder.

pip install -r requirements.txt

### .env file

```text
FLASK_SECRET_KEY=your_random_secret_key_here
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
```

