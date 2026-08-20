/**
 * A simple in-memory data store for demonstration purposes.
 * In a real-world scenario, this would be a connection to SQLite, PostgreSQL, etc.
 * 
 * We use an in-memory array to satisfy the requirement of storing jobs quickly
 * and avoiding external dependencies that could complicate deployment for this test.
 */
class Database {
    constructor() {
        this.jobs = []; // Array to store job objects
        this.status = {
            lastRunTime: null,
            success: true,
            totalJobsStored: 0,
            message: "System initialized"
        };
    }

    /**
     * Save newly ingested jobs and update the system status.
     * Includes simple deduplication.
     */
    saveJobs(newJobs) {
        // Simple deduplication based on job URL
        const existingUrls = new Set(this.jobs.map(job => job.url));
        const filteredNewJobs = newJobs.filter(job => !existingUrls.has(job.url));
        
        // Prepend new jobs so they appear at the top
        this.jobs = [...filteredNewJobs, ...this.jobs]; 
        
        // Update health metrics
        this.status.totalJobsStored = this.jobs.length;
        this.status.lastRunTime = new Date().toISOString();
        this.status.success = true;
        this.status.message = `Successfully ingested ${filteredNewJobs.length} new jobs.`;
        
        console.log(`[DB] Saved ${filteredNewJobs.length} new jobs. Total: ${this.jobs.length}`);
    }

    /**
     * Retrieve all jobs, optionally filtering by source.
     */
    getJobs(source = null) {
        if (source) {
            return this.jobs.filter(job => job.source && job.source.toLowerCase() === source.toLowerCase());
        }
        return this.jobs;
    }

    /**
     * Update the health status when an ingestion run fails.
     */
    updateFailureStatus(message) {
        this.status.lastRunTime = new Date().toISOString();
        this.status.success = false;
        this.status.message = message;
        console.error(`[DB] Ingestion failed: ${message}`);
    }

    /**
     * Return current pipeline health metrics.
     */
    getHealth() {
        return this.status;
    }
}

// Export a singleton instance so it persists across requests
module.exports = new Database();
