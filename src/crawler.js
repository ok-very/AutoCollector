
import puppeteer from 'puppeteer';
import fs from 'fs-extra';
import path from 'path';

// Config
const BASE_DIR = "../";
const JSON_PATH = path.join(BASE_DIR, "artist_metadata.json");

/**
 * Scrapes artist data from a URL without saving to disk.
 * Returns { artist: {name, bio}, works: [] }
 */
export async function scrapeArtist(url) {
    // Ensure protocol
    if (!url.startsWith('http')) url = 'https://' + url;

    console.log(`Scraping URL (Puppeteer): ${url}`);

    let result = {
        artist: { name: "Unknown", bio: "" },
        works: []
    };

    const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    try {
        const page = await browser.newPage();

        // --- STEP A: BIO EXTRACTION ---
        console.log("  Loading home...");
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });

        let title = await page.title();
        result.artist.name = title.split('|')[0].split('-')[0].trim();

        console.log("  Looking for Bio link...");
        const aboutUrl = await page.evaluate(() => {
            const anchors = Array.from(document.querySelectorAll('a'));
            return anchors.find(a => ['about', 'bio', 'biography', 'cv', 'profile'].includes(a.innerText.toLowerCase().trim()))?.href;
        });

        if (aboutUrl) {
            console.log(`  -> Found About page: ${aboutUrl}`);
            await page.goto(aboutUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        }

        result.artist.bio = await page.evaluate(() => {
            document.querySelectorAll('script, style, noscript, svg, form, nav, header, footer, iframe, link').forEach(e => e.remove());
            const p = Array.from(document.querySelectorAll('p'));
            const text = p.map(e => e.innerText).join('\n\n');
            return text.length > 200 ? text : document.body.innerText;
        });

        // Clean Bio
        if (result.artist.bio) {
            result.artist.bio = result.artist.bio.split('\n').filter(l => l.length > 40 && !l.includes('{')).join('\n\n');
        }
        console.log(`  -> Bio Length: ${result.artist.bio ? result.artist.bio.length : 0}`);


        // --- STEP B: IMAGE EXTRACTION ---
        console.log("  Looking for Work/Gallery link...");
        const workUrl = await page.evaluate(() => {
            const anchors = Array.from(document.querySelectorAll('a'));
            return anchors.find(a => ['work', 'portfolio', 'gallery', 'projects'].includes(a.innerText.toLowerCase().trim()))?.href;
        });

        const targetGallery = workUrl || url;
        if (page.url() !== targetGallery) {
            console.log(`  -> Navigating to Gallery: ${targetGallery}`);
            await page.goto(targetGallery, { waitUntil: 'networkidle2', timeout: 30000 });
        }

        // Helper to extract images from current page
        const extractImagesFromPage = async (p) => {
            console.log("  Extracting images from page...");
            // Aggressive Scroll
            await p.evaluate(async () => {
                const distance = 100;
                const delay = 100;
                const totalHeight = document.body.scrollHeight;
                let timer = setInterval(() => {
                    window.scrollBy(0, distance);
                    if (window.scrollY >= totalHeight) clearInterval(timer);
                }, delay);
                await new Promise(resolve => setTimeout(resolve, 3000));
            });

            return await p.evaluate(() => {
                const localWorks = [];
                const processedSrcs = new Set();
                const imgs = Array.from(document.querySelectorAll('img'));

                imgs.forEach(img => {
                    let src = img.currentSrc || img.src;
                    if (img.dataset.image) src = img.dataset.image;
                    if (img.dataset.src) src = img.dataset.src;

                    // Rect check
                    const rect = img.getBoundingClientRect();
                    // relax criteria significantly
                    if ((rect.width || img.width) < 50 || (rect.height || img.height) < 50) return;

                    if (!src || !src.startsWith('http')) return;

                    // Squarespace clean
                    if (src.includes('squarespace.com')) {
                        if (src.includes('?')) src = src.split('?')[0];
                        src += '?format=2500w';
                    }

                    if (processedSrcs.has(src)) return;
                    processedSrcs.add(src);

                    let caption = "";
                    const fig = img.closest('figure');
                    if (fig && fig.querySelector('figcaption')) {
                        caption = fig.querySelector('figcaption').innerText;
                    }

                    localWorks.push({
                        title: img.alt || "Untitled",
                        src: src,
                        caption_text: caption.trim()
                    });
                });
                return localWorks;
            });
        };

        // 1. Try extracting from current page (Index)
        result.works = await extractImagesFromPage(page);
        console.log(`  -> Found ${result.works.length} images on Index.`);

        // 2. If few images, OR for compendium, try to find project links and Deep Crawl
        if (result.works.length < 100) {
            console.error("  -> Looking for project links for compendium...");
            await new Promise(r => setTimeout(r, 1000));

            let projectLinks = [];
            try {
                const currentUrl = page.url();
                console.error(`  -> Current URL: ${currentUrl}`);

                projectLinks = await page.evaluate((cUrl) => {
                    const anchors = Array.from(document.querySelectorAll('a'));
                    const candidates = anchors
                        .map(a => a.href)
                        .filter(href => href.startsWith(window.location.origin)) // internal
                        .filter(href => !href.includes('#') && !href.includes('mailto'))
                        .filter(href => {
                            // crude heuristics for project pages
                            return href.includes('/project') || href.includes('/work') || href.includes('/bfa') || href.includes('/portfolio');
                        })
                        // dedup
                        .filter((v, i, a) => a.indexOf(v) === i);

                    // Exclude current page and common nav
                    const exclude = ['/about', '/contact', '/shop', '/cart', cUrl];
                    return candidates.filter(href => !exclude.some(ex => href.includes(ex)));
                }, currentUrl);
            } catch (e) {
                console.error(`  -> Error finding project links: ${e.message}`);
            }

            console.error(`  -> Found ${projectLinks.length} potential project links.`);

            // Visit ALL project links for a compendium
            const linksToVisit = projectLinks;
            for (const link of linksToVisit) {
                console.error(`    -> Visiting Project: ${link}`);
                try {
                    await page.goto(link, { waitUntil: 'networkidle2', timeout: 20000 });
                    const projectImages = await extractImagesFromPage(page);
                    console.error(`      -> Found ${projectImages.length} images on page.`);
                    // Add unique with context
                    for (const pImg of projectImages) {
                        if (!result.works.find(w => w.src === pImg.src)) {
                            pImg.context = 'project'; // Mark as deep link context
                            result.works.push(pImg);
                        }
                    }
                    // Compendium cap (higher)
                    if (result.works.length >= 100) {
                        console.error("  -> Reached 100 images cap.");
                        break;
                    }
                } catch (e) {
                    console.error(`    -> Error visiting ${link}: ${e.message}`);
                }
            }
        }

        // --- STEP C: QUALITY SORTING ---
        console.log("  Sorting images by metadata quality...");
        result.works.forEach(w => {
            w.score = 0;
            // 1. Caption Quality
            if (w.caption_text && w.caption_text.length > 5 && !w.caption_text.includes(w.src.split('/').pop())) {
                w.score += 2;
            }
            // 2. Title Quality
            if (w.title && w.title !== "Untitled" && !w.title.includes('Image')) {
                w.score += 1;
            }
            // 3. Context Priority
            if (w.context === 'project') {
                w.score += 1;
            }
        });

        // Sort Descending
        result.works.sort((a, b) => b.score - a.score);

        console.log(`  -> Total images found: ${result.works.length}.`);

    } catch (err) {
        console.error("Crawl failed:", err.message);
    } finally {
        await browser.close();
    }

    return result;
}

// Legacy Wrapper
export async function crawlUrl(url) {
    const data = await scrapeArtist(url);
    const scrapedName = data.artist.name;
    const scrapedWorks = data.works;

    // --- LEGACY SAVE LOGIC ---
    // (Preserved for existing 'npm run crawl' calls if any)
    const safeName = scrapedName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const imageDir = path.join(BASE_DIR, "_extracted_images", safeName);
    await fs.ensureDir(imageDir);

    // Update Metadata
    let artists = [];
    if (fs.existsSync(JSON_PATH)) artists = await fs.readJson(JSON_PATH);

    let artist = artists.find(a => a.contact_info && a.contact_info.includes(url));
    if (!artist) {
        artist = { name: scrapedName, contact_info: `Website: ${url}`, works: [] };
        artists.push(artist);
    }
    artist.bio_web = data.artist.bio;
    artist.works = [];

    console.log(`  Downloading to ${imageDir}...`);
    for (let i = 0; i < scrapedWorks.length; i++) {
        const item = scrapedWorks[i];
        let ext = path.extname(item.src).split('?')[0] || '.jpg';
        if (ext.length > 5) ext = '.jpg';
        const filename = `web_image_${i + 1}${ext}`;
        const localPath = path.join(imageDir, filename);

        try {
            const resp = await fetch(item.src);
            if (resp.ok) {
                const buffer = await resp.arrayBuffer();
                await fs.writeFile(localPath, Buffer.from(buffer));
                artist.works.push({
                    title: item.title,
                    src: `_extracted_images/${safeName}/${filename}`,
                    caption_text: item.caption_text,
                    score: item.score
                });
            }
        } catch (e) { }
    }
    await fs.writeJson(JSON_PATH, artists, { spaces: 4 });
    console.log("Legacy Metadata saved.");
}

// CLI
if (process.argv[1] === import.meta.filename) {
    const arg = process.argv[2];
    if (arg) crawlUrl(arg);
}
