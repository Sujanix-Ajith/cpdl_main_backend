# 🚀 Backend Deployment Guide for Render (Flask Application)

This guide provides step-by-step instructions for deploying your Flask Electricity Billing Backend to **Render.com** (both as a native Python Web Service or Docker container).

---

## 📋 Prerequisites

1. A **GitHub** account containing your repository code.
2. A free **Render** account ([https://render.com](https://render.com)).
3. (Optional) A database instance (Render PostgreSQL, Supabase, or ElephantSQL).

---

## 🛠️ Method 1: Python Native Web Service (Recommended & Fastest)

### Step 1: Push Code to GitHub
Ensure all your project code is pushed to your GitHub repository.

### Step 2: Create a Web Service on Render
1. Log in to the [Render Dashboard](https://dashboard.render.com).
2. Click **New +** and select **Web Service**.
3. Choose **Build and deploy from a Git repository**.
4. Connect your GitHub repository containing this project.

### Step 3: Configure Service Details
Fill in the deployment settings as follows:

| Setting | Value |
| :--- | :--- |
| **Name** | `electricity-billing-backend` (or your preferred name) |
| **Region** | Select closest region (e.g. *Singapore*, *Oregon*, *Frankfurt*) |
| **Branch** | `main` (or `master`) |
| **Root Directory** | *(Leave blank)* |
| **Runtime** | **Python 3** |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `gunicorn run:app` |
| **Instance Type** | **Free** |

---

### Step 4: Configure Environment Variables
Scroll down to **Environment Variables** in Render and click **Add Environment Variable**:

| Key | Example Value / Purpose |
| :--- | :--- |
| `PYTHON_VERSION` | `3.11.0` |
| `FLASK_ENV` | `production` |
| `SECRET_KEY` | *(Click "Generate" or set a long random string)* |
| `JWT_SECRET_KEY` | *(Click "Generate" or set a long random string)* |
| `DATABASE_URL` | *(Optional: PostgreSQL URL or leave empty for default SQLite)* |

*(Note: Render automatically injects `$PORT` so `gunicorn run:app` binds to the correct port automatically)*

---

### Step 5: Deploy
Click **Create Web Service**. Render will pull your repository, install dependencies, and start `gunicorn`.

Once deployed, Render will generate a live URL for your backend:
`https://electricity-billing-backend.onrender.com`

---

## 🐳 Method 2: Deploying using Docker Container on Render

If you prefer using the provided `Dockerfile`:

1. On the Render Dashboard, click **New +** -> **Web Service**.
2. Connect your Git repository.
3. Under **Runtime**, select **Docker**.
4. Set **Dockerfile Path** to `./Dockerfile`.
5. Under Environment Variables, add:
   - `PORT`: `5000` (Render will map container port 5000 to HTTPS)
   - `FLASK_ENV`: `production`
   - `SECRET_KEY`: *(random secret)*
   - `JWT_SECRET_KEY`: *(random secret)*
6. Click **Create Web Service**.

---

## 📄 Method 3: Using Render Blueprint (`render.yaml`)

This repository includes a `render.yaml` file for automated setup:

1. Go to Render Dashboard -> **Blueprints**.
2. Click **New Blueprint Instance**.
3. Select your repository.
4. Render will automatically read `render.yaml` and configure the Web Service with 1-click!

---

## 🗄️ Database Setup (Render PostgreSQL)

If you want persistent PostgreSQL database storage instead of local SQLite:

1. In Render Dashboard, click **New +** -> **PostgreSQL**.
2. Name it `electricity-db` and select the **Free** tier.
3. Once created, copy the **Internal Database URL**.
4. Go to your Web Service settings -> **Environment Variables**.
5. Add/Update `DATABASE_URL` with the copied database connection string.
6. (If using SQLAlchemy/Psycopg2 with Render Postgres, convert `postgres://` prefix in URL to `postgresql://` if needed).

---

## 🔍 Verifying Your Deployed Backend

After deployment succeeds, test your endpoints using your Render URL (e.g., `https://your-app.onrender.com`):

1. **Health Check Endpoint**:
   ```http
   GET https://your-app.onrender.com/api/health
   ```
   *Expected Response:* `{"status": "ok", "timestamp": "..."}`

2. **Single Consumer Fetch with Meter Readings**:
   ```http
   GET https://your-app.onrender.com/api/v1/consumers/410PL100120S
   ```

3. **Swagger API Documentation**:
   Visit `https://your-app.onrender.com/apidocs/` in your browser.

---

## 🔗 Connecting Your Frontend to Render Backend

In your frontend application configuration (e.g. `.env` or API base config file):

```env
VITE_API_BASE_URL=https://your-app.onrender.com
```

Ensure CORS in your Flask app allows requests from your frontend domain (in `app/__init__.py`, `Flask-Cors` handles all origins by default).

---

🎉 **Congratulations! Your backend is now live on Render!**
