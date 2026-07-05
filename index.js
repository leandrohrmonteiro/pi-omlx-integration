/**
 * Pi + OMLX Memory Integration
 * Version 1.0.0
 *
 * Bridges OMLX's ProcessMemoryEnforcer with Pi's context compaction.
 *
 * What it does:
 * - Shows memory status in Pi's footer (via setStatus) — no input window bleeding
 * - Triggers Pi compaction when memory approaches OMLX hard limit
 *
 * What it does NOT do (OMLX handles natively):
 * - Polling for memory usage (ProcessMemoryEnforcer polls every 1s)
 * - Model eviction / request abortion at watermarks
 *
 * Usage: pi install git:github.com/leandromonteiro/pi-omlx-integration
 *        # or for quick testing:
 *        pi -e https://github.com/leandrohrmonteiro/pi-omlx-integration
 */

// Configurable via environment variables (no defaults — must be set by user)
const OMLX_API = process.env.OMLX_API || 'http://127.0.0.1:8000';
const OMLX_API_KEY = process.env.OMLX_API_KEY;

// Memory thresholds (aligned with OMLX custom tier defaults)
const CEILING_GB = 28;
const SOFT_THRESHOLD = 0.85;   // 85% = 23.8GB — Pi triggers compaction here
const HARD_THRESHOLD = 0.95;   // 95% = 26.6GB — OMLX hard abort

const GB = 1024 * 1024 * 1024;
const STATUS_KEY = 'omlx-memory';  // Same key = new value replaces old (no stacking)

export default function (pi) {
    let lastDisplayedPercent = -1;  // Track to avoid redundant status updates

    /**
     * Fetch current OMLX memory stats from /api/status.
     */
    async function getOMLXMemory() {
        try {
            const response = await fetch(`${OMLX_API}/api/status`, {
                headers: { 'Authorization': `Bearer ${OMLX_API_KEY}` }
            });
            if (response.ok) {
                const data = await response.json();
                const usedGB = (data.model_memory_used || 0) / GB;
                const maxGB = (data.model_memory_max || 0) / GB;
                return {
                    usage_gb: usedGB,
                    max_gb: maxGB,
                    usage_percent: maxGB > 0 ? (usedGB / maxGB) * 100 : 0,
                    ceiling_gb: data.model_memory_max_formatted || `${CEILING_GB}GB`
                };
            }
        } catch (err) {
            // OMLX not running or stats endpoint unavailable
        }
        return null;
    }

    /**
     * Update footer status bar with memory info.
     * Uses same key so new calls replace the previous display — no stacking.
     * Clears display when memory is safe (below 75%).
     */
    function updateFooterStatus(stats) {
        if (!pi.hasUI || !stats) return;

        const usagePercent = stats.usage_percent || 0;
        const usageGb = stats.usage_gb || 0;

        if (usagePercent >= HARD_THRESHOLD * 100) {
            // Critical: red status in footer + notify to ensure user sees it
            pi.setStatus(STATUS_KEY, `⚠ OMLX ${usagePercent.toFixed(0)}% — Compacting!`);
            pi.ui.notify(`OMLX memory critical: ${usageGb.toFixed(1)}GB / ${CEILING_GB}GB — Compacting...`, 'error');
        } else if (usagePercent >= SOFT_THRESHOLD * 100) {
            // Warning: amber status in footer
            pi.setStatus(STATUS_KEY, `⚡ OMLX ${usagePercent.toFixed(0)}% (${usageGb.toFixed(1)}GB/${CEILING_GB}GB)`);
        } else if (usagePercent >= 75) {
            // Approach warning: subtle footer indicator
            pi.setStatus(STATUS_KEY, `OMLX ${usagePercent.toFixed(0)}%`);
        } else {
            // Safe: clear footer status (no noise when everything is fine)
            pi.setStatus(STATUS_KEY, undefined);
        }

        lastDisplayedPercent = usagePercent;
    }

    // --- Commands ---

    pi.registerCommand('omlx-memory', {
        description: 'Show current OMLX memory usage in terminal',
        handler: async (args, ctx) => {
            const stats = await getOMLXMemory();
            if (!stats) {
                console.log('OMLX not running or stats unavailable');
                return;
            }
            console.log(`OMLX Memory: ${stats.usage_gb.toFixed(2)}GB / ${stats.ceiling_gb} (${stats.usage_percent.toFixed(1)}%)`);
        }
    });

    pi.registerCommand('omlx-compact-safely', {
        description: 'Check memory and trigger compaction if needed',
        handler: async (args, ctx) => {
            const stats = await getOMLXMemory();
            if (!stats) {
                console.log('OMLX not reachable');
                return;
            }

            const usagePercent = stats.usage_percent || 0;
            const usageGb = stats.usage_gb || 0;

            if (usagePercent >= HARD_THRESHOLD * 100) {
                console.log(`Critical: ${usageGb.toFixed(1)}GB / ${CEILING_GB}GB (${usagePercent.toFixed(0)}%) — Compacting now.`);
                pi.compact({
                    customInstructions: 'Prioritize keeping recent context. Discard older turns aggressively.'
                });
            } else if (usagePercent >= SOFT_THRESHOLD * 100) {
                console.log(`Warning: ${usageGb.toFixed(1)}GB / ${CEILING_GB}GB (${usagePercent.toFixed(0)}%) — Compaction recommended.`);
                pi.compact({
                    customInstructions: 'Summarize older context. Keep essential recent information.'
                });
            } else {
                console.log(`Memory OK: ${usageGb.toFixed(1)}GB / ${CEILING_GB}GB (${usagePercent.toFixed(0)}%)`);
            }
        }
    });

    // --- Auto compaction on turn_end ---

    pi.on('turn_end', async (event, ctx) => {
        const stats = await getOMLXMemory();
        if (!stats || !stats.usage_gb) return;

        const usagePercent = stats.usage_percent;
        const usageGb = stats.usage_gb;

        // Update footer status (non-intrusive)
        updateFooterStatus(stats);

        // Auto-trigger compaction at hard threshold
        if (usagePercent >= HARD_THRESHOLD * 100) {
            pi.compact({
                customInstructions: 'Aggressively summarize old context. Keep only essential recent information.'
            });
        }
    });

    // --- Initial status on session start ---

    pi.on('session_start', async (event, ctx) => {
        const stats = await getOMLXMemory();
        if (stats) updateFooterStatus(stats);
    });
}
