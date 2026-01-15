
import { scrapeArtist } from './src/crawler.js';

async function test() {
    try {
        console.log("Starting test crawl...");
        const result = await scrapeArtist('https://www.mraj.art');
        console.log("Crawl Result Works Count:", result.works.length);
        console.log("Crawl Result Works Names:", result.works.map(w => w.title));
    } catch (e) {
        console.error("Test failed:", e);
    }
}

test();
