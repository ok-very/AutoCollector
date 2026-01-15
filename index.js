
import { crawlUrl } from './src/crawler.js';
import { execSync } from 'child_process';

const url = process.argv[2];

async function main() {
    if (!url) {
        console.log("Usage: node index.js <artist_url>");
        console.log("  Autofills metadata from the web and generates a tearsheet.");
        return;
    }

    console.log(`\n--- STEP 1: Crawling ${url} ---`);
    await crawlUrl(url);

    console.log(`\n--- STEP 2: Generating Tearsheet ---`);
    try {
        execSync('npm run generate', { stdio: 'inherit' });
    } catch (err) {
        console.error("Generation failed:", err);
    }

    console.log(`\n--- DONE ---`);
}

main();
