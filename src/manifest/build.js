
/**
 * Builds the standard manifest object for a run.
 * @param {Object} params
 * @param {string} params.runId - Unique ID of the run
 * @param {string} params.timestamp - ISO timestamp
 * @param {string} params.sourceUrl - The URL that was crawled
 * @param {Object} params.artist - { name, bio, contact }
 * @param {Array} params.assets - Array of { relativePath, filename, hash, size, title, caption_text, originalSrc }
 * @param {string} params.status - "success" | "partial" | "failed"
 */
export function buildManifest({
    runId,
    timestamp,
    sourceUrl,
    artist,
    assets = [],
    status = "success"
}) {
    return {
        schemaVersion: "1.0.0",
        runId: runId,
        timestamp: timestamp || new Date().toISOString(),
        source: {
            url: sourceUrl,
            crawledAt: new Date().toISOString()
        },
        artist: {
            name: artist.name || "Unknown",
            bio: artist.bio || "",
            contact: artist.contact_info || ""
        },
        // Transform internal asset objects to manifest schema
        assets: assets.map(a => ({
            id: a.hash, // Use hash as ID for deduplication focus
            filename: a.filename,
            path: a.relativePath, // Relative to the manifest.json file
            type: "image", // Currently only handling images
            metadata: {
                title: a.title || "Untitled",
                caption: a.caption_text || "",
                originalUrl: a.originalSrc
            },
            technical: {
                sizeBytes: a.size,
                hash: a.hash,
                extension: a.filename.split('.').pop()
            }
        })),
        status: status
    };
}
