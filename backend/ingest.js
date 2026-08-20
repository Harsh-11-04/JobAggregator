const db = require('./database');
const { getRandomUserAgent } = require('./user_agents');
const { fetchWithBackoff, isCircuitBreakerOpen } = require('./resilience');

const PRIMARY_API_URL = 'https://remotive.com/api/remote-jobs?limit=50'; // Using limit to keep the demo fast
// A fallback static data source in case the primary API is down or blocking us
const FALLBACK_MOCK_DATA = [
    {
        id: "fallback-1",
        title: "Senior Backend Engineer (Fallback)",
        company_name: "Mock Company Inc.",
        candidate_required_location: "Remote",
        url: "https://example.com/jobs/1",
        source: "mock-fallback"
    },
    {
        id: "fallback-2",
        title: "Frontend Developer (Fallback)",
        company_name: "Mock Company Inc.",
        candidate_required_location: "Worldwide",
        url: "https://example.com/jobs/2",
        source: "mock-fallback"
    }
];

/**
 * Validates the schema of a job object pulled from the API.
 * If the API changes its response structure, we catch it here instead of crashing.
 * Missing fields get default values and trigger warnings.
 */
function validateAndNormalizeJob(rawJob) {
    const job = {
        id: rawJob.id || `unknown-${Date.now()}-${Math.random()}`,
        title: rawJob.title || 'Unknown Title',
        company: rawJob.company_name || 'Unknown Company',
        location: rawJob.candidate_required_location || 'Not Specified',
        url: rawJob.url || '#',
        source: 'remotive'
    };

    // Log warnings for schema changes
    if (!rawJob.title) console.warn(`[Schema Warning] Missing 'title' on job ID: ${job.id}`);
    if (!rawJob.company_name) console.warn(`[Schema Warning] Missing 'company_name' on job ID: ${job.id}`);
    if (!rawJob.url) console.warn(`[Schema Warning] Missing 'url' on job ID: ${job.id}`);

    return job;
}

/**
 * Executes a single ingestion run.
 */
async function runIngestion() {
    console.log('[Ingestion] Starting ingestion run...');
    
    // 1. Session / Identity Management
    // For this run, we pick a User-Agent to act as our "identity" for this session
    const currentSessionUserAgent = getRandomUserAgent();
    console.log(`[Ingestion] Using Session User-Agent: ${currentSessionUserAgent}`);

    const options = {
        method: 'GET',
        headers: {
            'User-Agent': currentSessionUserAgent,
            'Accept': 'application/json',
            // Adding typical browser headers to look more authentic
            'Accept-Language': 'en-US,en;q=0.9',
            'Connection': 'keep-alive'
        }
    };

    try {
        if (isCircuitBreakerOpen()) {
            throw new Error('Circuit Breaker is OPEN. Aborting run.');
        }

        // 2. Fetch data using our Resilience Layer (Backoff, Jitter, Circuit Breaker)
        const response = await fetchWithBackoff(PRIMARY_API_URL, options);
        const data = await response.json();

        // Ensure the expected data structure exists
        if (!data || !data.jobs || !Array.isArray(data.jobs)) {
            throw new Error('API response structure has changed significantly (missing data.jobs array).');
        }

        // 3. Schema Validation & Normalization
        const normalizedJobs = data.jobs.map(validateAndNormalizeJob);
        
        // 4. Save to Database
        db.saveJobs(normalizedJobs);
        console.log(`[Ingestion] Successfully ingested ${normalizedJobs.length} jobs from Primary API.`);

    } catch (error) {
        console.error(`[Ingestion Error] Primary API failed: ${error.message}`);
        
        // 5. Fallback Mechanism (Plan B)
        console.log('[Ingestion] Activating Fallback Data Source (Plan B)...');
        db.saveJobs(FALLBACK_MOCK_DATA);
        
        // We update the system status to indicate we had to use the fallback, 
        // but the pipeline itself is technically still "up" because it handled the failure gracefully.
        db.updateFailureStatus(`Primary API failed (${error.message}). Used fallback data.`);
    }
}

module.exports = {
    runIngestion
};
