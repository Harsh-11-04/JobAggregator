const fetch = require('node-fetch');

// Circuit Breaker State
const circuitBreaker = {
    failures: 0,
    maxFailures: 5,
    state: 'CLOSED', // 'CLOSED' (normal), 'OPEN' (paused)
    lastFailureTime: null,
    cooldownPeriodMs: 5 * 60 * 1000 // 5 minutes pause after max failures
};

/**
 * Helper to pause execution for a given number of milliseconds.
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Adds random delay (jitter) between requests to simulate human behavior.
 * Bots usually make requests at exact intervals; humans/browsers do not.
 */
async function applyJitter(minMs = 500, maxMs = 2000) {
    const jitterMs = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    console.log(`[Jitter] Delaying for ${jitterMs}ms to avoid detection.`);
    await delay(jitterMs);
}

/**
 * Checks if the circuit breaker is open (blocking requests).
 * If open, it checks if the cooldown period has passed to transition to half-open/closed.
 */
function isCircuitBreakerOpen() {
    if (circuitBreaker.state === 'OPEN') {
        const now = Date.now();
        if (now - circuitBreaker.lastFailureTime > circuitBreaker.cooldownPeriodMs) {
            console.log('[Circuit Breaker] Cooldown period over. Attempting to close circuit.');
            circuitBreaker.state = 'CLOSED';
            circuitBreaker.failures = 0;
            return false;
        }
        console.warn(`[Circuit Breaker] OPEN. Requests blocked for another ${Math.ceil((circuitBreaker.cooldownPeriodMs - (now - circuitBreaker.lastFailureTime)) / 1000)} seconds.`);
        return true;
    }
    return false;
}

/**
 * Records a successful request, resetting the circuit breaker.
 */
function recordSuccess() {
    if (circuitBreaker.failures > 0 || circuitBreaker.state !== 'CLOSED') {
        console.log('[Circuit Breaker] Success recorded. Resetting failures.');
    }
    circuitBreaker.failures = 0;
    circuitBreaker.state = 'CLOSED';
}

/**
 * Records a failure. If max failures are reached, opens the circuit breaker.
 */
function recordFailure() {
    circuitBreaker.failures += 1;
    circuitBreaker.lastFailureTime = Date.now();
    console.error(`[Circuit Breaker] Failure recorded (${circuitBreaker.failures}/${circuitBreaker.maxFailures}).`);
    
    if (circuitBreaker.failures >= circuitBreaker.maxFailures) {
        console.error('[Circuit Breaker] MAX FAILURES REACHED. Circuit state changed to OPEN for 5 minutes.');
        circuitBreaker.state = 'OPEN';
    }
}

/**
 * Wrapper around node-fetch that implements Exponential Backoff and Jitter.
 * 
 * Exponential Backoff: If a request fails (e.g., 429 Too Many Requests),
 * we wait progressively longer before retrying (2s, 4s, 8s, etc.).
 * 
 * @param {string} url - The URL to fetch
 * @param {object} options - Fetch options (headers, method, etc.)
 * @param {number} maxRetries - Maximum number of retry attempts
 * @param {number} baseDelayMs - Base delay for backoff calculation
 */
async function fetchWithBackoff(url, options = {}, maxRetries = 3, baseDelayMs = 2000) {
    if (isCircuitBreakerOpen()) {
        throw new Error('Circuit Breaker is OPEN. Halting request to prevent IP ban.');
    }

    let attempt = 0;
    
    while (attempt <= maxRetries) {
        try {
            // Apply jitter before every request to appear human
            await applyJitter();
            
            console.log(`[Fetch] Attempt ${attempt + 1} of ${maxRetries + 1} for ${url}`);
            const response = await fetch(url, options);

            // Handle rate limiting specifically (HTTP 429)
            if (response.status === 429) {
                console.warn(`[Fetch] 429 Rate Limit hit. Attempt ${attempt + 1}.`);
                // Throw specific error to trigger backoff
                throw new Error('RateLimitHit');
            }

            if (!response.ok) {
                throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
            }

            // Success - reset circuit breaker
            recordSuccess();
            return response;
            
        } catch (error) {
            console.error(`[Fetch Error] ${error.message}`);
            
            if (attempt === maxRetries) {
                // Out of retries, record failure for circuit breaker and bubble up
                recordFailure();
                throw new Error(`Failed to fetch after ${maxRetries} retries: ${error.message}`);
            }
            
            // Calculate exponential backoff delay: baseDelay * (2 ^ attempt)
            // attempt 0 -> 2s, attempt 1 -> 4s, attempt 2 -> 8s
            const backoffDelay = baseDelayMs * Math.pow(2, attempt);
            console.log(`[Backoff] Waiting ${backoffDelay}ms before retry...`);
            await delay(backoffDelay);
            
            attempt++;
        }
    }
}

module.exports = {
    fetchWithBackoff,
    isCircuitBreakerOpen,
    applyJitter
};
