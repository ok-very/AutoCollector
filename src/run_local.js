
import { scrapeArtist } from './crawler.js';
import { LocalStorageAdapter } from './storage/local_documents.js';
import { buildManifest } from './manifest/build.js';

/**
 * Main Pipeline: Scrape -> Storage -> Manifest
 */
export async function runPipeline(url) {
    if (!url) throw new Error("URL required");

    // 1. Scrape
    const rawData = await scrapeArtist(url);
    if (!rawData.artist.name || rawData.artist.name === "Unknown Artist") {
        console.warn("Could not determine artist name, using Hostname fallback");
        try { rawData.artist.name = new URL(url).hostname; } catch (e) { }
    }

    console.log(`\n--- Processing for Artist: ${rawData.artist.name} ---`);

    // 2. Init Storage
    const storage = new LocalStorageAdapter();
    await storage.init(rawData.artist.name);
    const runInfo = await storage.startRun();
    console.log(`Run Started: ${runInfo.runId}`);
    console.log(`Path: ${runInfo.path}`);

    // 3. Save Assets
    const validAssets = [];
    console.log(`Downloading ${rawData.works.length} images...`);

    for (let work of rawData.works) {
        try {
            console.log(` Fetching: ${work.src}`);
            const resp = await fetch(work.src);
            if (!resp.ok) continue;

            const buffer = Buffer.from(await resp.arrayBuffer());
            const savedItem = await storage.saveAsset(buffer, work.src);

            // Enrich asset entry with metadata from scrape
            validAssets.push({
                ...savedItem,
                title: work.title,
                caption_text: work.caption_text,
                originalSrc: work.src
            });
        } catch (err) {
            console.error(`  Failed to download ${work.src}: ${err.message}`);
        }
    }

    // 4. Build & Save Manifest
    const manifest = buildManifest({
        runId: runInfo.runId,
        sourceUrl: url,
        artist: {
            name: rawData.artist.name,
            bio: rawData.artist.bio,
            contact_info: url
        },
        assets: validAssets,
        status: validAssets.length > 0 ? "success" : "partial"
    });

    const manifestPath = await storage.saveManifest(manifest);
    await storage.updateLatestPointer();

    console.log(`\nPipeline Complete!`);
    console.log(`Manifest saved to: ${manifestPath}`);
    return manifestPath;
}

// CLI Entry
if (process.argv[1] === import.meta.filename) {
    const url = process.argv[2];
    if (url) {
        runPipeline(url).catch(e => console.error(e));
    } else {
        console.log("Usage: node src/run_local.js <URL>");
    }
}
