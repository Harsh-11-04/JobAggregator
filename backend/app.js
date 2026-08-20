const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

// Note: ingestModule will be created in the next steps
let ingestModule;
try {
    ingestModule = require('./ingest');
} catch (e) {
    console.log("ingest module not yet created, skipping require for now");
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files from the 'frontend' directory
app.use(express.static(path.join(__dirname, '../frontend')));

/**
 * GET /api/jobs
 * Returns all stored jobs (JSON). Supports optional ?source= filter.
 */
app.get('/api/jobs', (req, res) => {
    const source = req.query.source;
    const jobs = db.getJobs(source);
    res.json(jobs);
});

/**
 * POST /api/ingest
 * Manually triggers a new ingestion run.
 */
app.post('/api/ingest', async (req, res) => {
    console.log('Manual ingestion triggered via API.');
    
    if (ingestModule && typeof ingestModule.runIngestion === 'function') {
        // Run asynchronously to avoid blocking the HTTP response
        ingestModule.runIngestion()
            .then(() => console.log('Manual ingestion run complete.'))
            .catch(err => console.error('Manual ingestion failed:', err));
            
        res.status(202).json({ message: 'Ingestion pipeline triggered successfully.' });
    } else {
        res.status(500).json({ error: 'Ingestion module not fully initialized yet.' });
    }
});

/**
 * GET /api/health
 * Returns the status of the pipeline (last run time, success/failure, total jobs).
 */
app.get('/api/health', (req, res) => {
    const status = db.getHealth();
    res.json(status);
});

// Fallback to serve index.html for any other route (SPA style behavior)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
