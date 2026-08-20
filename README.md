# Job Aggregator

A resilient, deployed-ready web application demonstrating advanced data ingestion patterns (anti-detection, exponential backoff, circuit breaking).

## Tech Stack
*   **Backend:** Node.js, Express
*   **Frontend:** HTML, CSS (Vanilla, modern styling), JavaScript
*   **Database:** In-memory array (for demonstration speed, easily swappable to SQLite)

## Local Setup

1.  **Install Node.js** (v14 or higher).
2.  Navigate to the `backend` directory:
    ```bash
    cd backend
    ```
3.  Install dependencies:
    ```bash
    npm install
    ```
4.  Start the server:
    ```bash
    npm start
    ```
5.  Open your browser and navigate to `http://localhost:3000`.

## Deployment Instructions (Render.com)

This application is ready to be deployed to Render for free.

1.  **Push to GitHub:** Commit this repository and push it to a public or private GitHub repository.
2.  **Create a Web Service on Render:**
    *   Go to [Render Dashboard](https://dashboard.render.com/).
    *   Click "New" -> "Web Service".
    *   Connect your GitHub account and select this repository.
3.  **Configure the Service:**
    *   **Name:** `job-aggregator-demo` (or similar)
    *   **Root Directory:** `backend` (Important! Render needs to run from the backend folder)
    *   **Environment:** `Node`
    *   **Build Command:** `npm install`
    *   **Start Command:** `node app.js`
    *   **Instance Type:** Free
4.  **Environment Variables (Optional):**
    *   You don't need any special variables for the default Remotive API.
    *   Render automatically assigns a `PORT` variable.
5.  **Deploy:** Click "Create Web Service". Render will build and deploy the app.
6.  **Access:** Once deployed, Render will provide a URL (e.g., `https://job-aggregator-demo.onrender.com`).

## Deployment Instructions (Railway.app)

1.  **Push to GitHub.**
2.  **Create a Project on Railway:**
    *   Go to [Railway Dashboard](https://railway.app/).
    *   Click "New Project" -> "Deploy from GitHub repo".
    *   Select this repository.
3.  **Configure Root Directory:**
    *   Once the project is created, go to the Service Settings.
    *   Under "Build", set the **Root Directory** to `/backend`.
4.  **Deploy:** Railway will automatically detect the `package.json` in the `/backend` folder and run `npm install` and `npm start`.

## Project Structure
*   `backend/app.js`: Express server and API routes.
*   `backend/ingest.js`: Core ingestion logic and schema validation.
*   `backend/resilience.js`: Exponential backoff, jitter, and circuit breaker.
*   `backend/user_agents.js`: Pool of rotating User-Agents.
*   `frontend/index.html`: The user-facing dashboard.
