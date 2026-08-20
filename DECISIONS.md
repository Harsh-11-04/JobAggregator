# Design Decisions & Strategy

This document outlines the architectural decisions made for the Job Aggregator application, specifically focusing on ingestion strategies and resilience patterns designed to mimic human traffic and prevent automated detection.

## 1. Detection Surface

Modern platforms use various techniques to detect automated clients. Here is what gives automated clients away and how this design accounts for it:

*   **Static/Default Headers:** HTTP clients like `node-fetch` or `axios` send default `User-Agent` strings (e.g., `node-fetch/1.0`).
    *   **Mitigation:** We rotate through a pool of 10 real-world browser `User-Agent` strings (Chrome, Firefox, Safari on various OSs) for every request. We also include common browser headers (`Accept-Language`, `Connection: keep-alive`).
*   **Predictable Request Timing:** Bots often scrape at exactly 1000ms intervals. Humans do not.
    *   **Mitigation:** A **Jitter** function is applied before every request, injecting a random delay between 500ms and 2000ms to simulate human unpredictability.
*   **Aggressive Retries on Failure:** Bots often hammer a server when they receive a 429 (Too Many Requests) or 500 error.
    *   **Mitigation:** We use an **Exponential Backoff** strategy. If a request fails, the system waits progressively longer (2s, 4s, 8s) before retrying, respecting the server's load.

## 2. Ingestion Strategy

Our strategy aims to pull data reliably while staying under the radar:

*   **Session/Identity Management:** When a new ingestion run is triggered, a single `User-Agent` is selected from the pool and used for the duration of that "session." This prevents the suspicious behavior of a single IP address rapidly cycling through different browsers within milliseconds.
*   **Pacing:** The combination of Exponential Backoff and Jitter ensures that we do not overwhelm the target API.
*   **Fallback (Plan B):** If the primary data source begins blocking us aggressively or goes down, the ingestion script automatically falls back to a local, mock JSON dataset. This ensures the dashboard always has data to display, maintaining perceived uptime for the end-user while alerts are generated in the backend logs.

## 3. Resilience

APIs change, go down, or actively block scrapers. This system is designed to keep running:

*   **Circuit Breaker Pattern:** If we experience 5 consecutive failures (e.g., a hard IP ban or API outage), the circuit breaker trips to the `OPEN` state. All ingestion requests are immediately paused for 5 minutes. This prevents us from hammering a dead/blocking endpoint and risking a permanent infrastructure-level ban.
*   **Schema Validation:** APIs often change their JSON structure without warning. Instead of assuming the data structure is perfect (which causes fatal crashes), our validation function checks for required fields. If fields are missing, it provides safe default values and logs a `[Schema Warning]`, allowing the application to continue running.

## 4. Where I'd Stop (Ethical Boundaries)

While technical circumvention is possible, it is essential to respect the Terms of Service (ToS) and the infrastructure of other companies.

*   **The Line:** I will simulate browser headers, manage pacing, and handle rate limits gracefully because these are standard resilience practices that also protect the target server.
*   **Where I Stop:** I will not bypass authentication mechanisms (e.g., attempting to reverse-engineer private API keys from obfuscated client code), solve CAPTCHAs programmatically, or attempt to overwhelm a server to cause a Denial of Service (DoS).
*   **Respecting ToS:** If an API explicitly prohibits scraping via a `robots.txt` or ToS, and provides no paid tier, the ethical approach is to seek an official partnership or use an alternative data provider. This project uses the free, public Remotive API, which permits open access, aligning with ethical data ingestion practices.
