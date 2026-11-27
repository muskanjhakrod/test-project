# from flask import Flask

# app = Flask(__name__)

# @app.route("/")
# def hello():
#     return "Hello, World!"

# if __name__ == "__main__":
#     app.run(debug=True)
import os
from functools import wraps
from datetime import datetime, timezone
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from pymongo import MongoClient
import firebase_admin
from firebase_admin import credentials, auth
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "change-this-to-a-random-64-char-hex-string")

# 1. Initialize Firebase Admin SDK (Verifies real tokens from Google, Email & Phone OTP)
cred = credentials.Certificate("serviceAccountKey.json")
firebase_admin.initialize_app(cred)

# 2. Connect to MongoDB
mongo_client = MongoClient(os.getenv("MONGO_URI", "mongodb://localhost:27017/"))
db = mongo_client["vinayak_collection"]
users_col = db["users"]
users_col.create_index("firebase_uid", unique=True)


# Decorator to protect checkout/profile routes
def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "user_uid" not in session:
            return redirect(url_for("auth_page"))
        return f(*args, **kwargs)
    return decorated


@app.route("/")
def home():
    user = None
    if "user_uid" in session:
        user = users_col.find_one({"firebase_uid": session["user_uid"]}, {"_id": 0})
    return render_template("index.html", user=user)


@app.route("/auth")
def auth_page():
    if "user_uid" in session:
        return redirect(url_for("home"))
    return render_template("auth.html")


@app.route("/api/session-login", methods=["POST"])
def session_login():
    """Receives real Firebase ID token from frontend, verifies signature, and creates Flask session."""
    data = request.get_json()
    id_token = data.get("idToken")
    full_name = data.get("name", "").strip()
    decoded_token = auth.verify_id_token(id_token)
    provider = decoded_token.get("firebase", {}).get("sign_in_provider", "unknown")

        # Block unverified email/password accounts (Google & Phone OTP are already verified)
    if provider == "password" and not decoded_token.get("email_verified", False):
        return jsonify({"error": "Email not verified. Please click the link sent to your inbox."}), 403

    if not id_token:
        return jsonify({"error": "Missing authentication token"}), 400

    try:
        # Cryptographically verify token with Google's public keys
        decoded_token = auth.verify_id_token(id_token)
        uid = decoded_token["uid"]
        email = decoded_token.get("email")
        phone = decoded_token.get("phone_number")
        name = full_name or decoded_token.get("name") or "Vinayak Guest"
        provider = decoded_token.get("firebase", {}).get("sign_in_provider", "unknown")

        # Upsert user in MongoDB
        users_col.update_one(
            {"firebase_uid": uid},
            {
                "$set": {
                    "email": email,
                    "phone": phone,
                    "provider": provider,
                    "last_login": datetime.now(timezone.utc),
                },
                "$setOnInsert": {
                    "firebase_uid": uid,
                    "name": name,
                    "wishlist": [],
                    "cart": [],
                    "created_at": datetime.now(timezone.utc),
                },
            },
            upsert=True,
        )

        # Store verified user in secure server-side session
        session["user_uid"] = uid
        return jsonify({"status": "success", "redirect": url_for("home")})

    except auth.InvalidIdTokenError:
        return jsonify({"error": "Invalid or expired authentication token"}), 401
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("home"))


if __name__ == "__main__":
    app.run(debug=True)

