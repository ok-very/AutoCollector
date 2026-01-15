
import fs from 'fs-extra';
import path from 'path';
import crypto from 'crypto';
import os from 'os';

export class LocalStorageAdapter {
    constructor(baseDirName = "AutoCollector") {
        this.baseRoot = path.join(os.homedir(), "Documents", baseDirName);
        this.artistDir = null;
        this.runDir = null;
        this.assetsDir = null;
        this.runId = null;
    }

    /**
     * Initialize the adapter for a specific artist.
     * @param {string} artistName - The display name of the artist.
     */
    async init(artistName) {
        // Create a filesystem-safe slug (e.g., "Mustaali Raj" -> "Mustaali_Raj")
        const slug = artistName.replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_');
        this.artistDir = path.join(this.baseRoot, slug);

        await fs.ensureDir(this.artistDir);
        return this.artistDir;
    }

    /**
     * Start a new run session, creating a timestamped folder.
     */
    async startRun() {
        if (!this.artistDir) throw new Error("Adapter not initialized with artist name.");

        // Unique Run ID: YYYY-MM-DDTHH-mm-ss_Random
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const shortId = crypto.randomBytes(3).toString('hex');
        this.runId = `${timestamp}_${shortId}`;

        this.runDir = path.join(this.artistDir, "runs", this.runId);
        this.assetsDir = path.join(this.runDir, "assets");

        await fs.ensureDir(this.runDir);
        await fs.ensureDir(this.assetsDir);

        return {
            runId: this.runId,
            path: this.runDir
        };
    }

    /**
     * Save a binary buffer (image) to the assets folder.
     * Returns the relative path and hash.
     */
    async saveAsset(buffer, originalFilename) {
        if (!this.runDir) throw new Error("Run not started.");

        const hash = crypto.createHash('sha256').update(buffer).digest('hex');

        // Preserve extension or default to .bin
        let ext = path.extname(originalFilename) || '.bin';
        // Basic sanitization
        const safeName = path.basename(originalFilename, ext).replace(/[^a-z0-9]/gi, '_').substr(0, 50);

        const finalFilename = `${safeName}_${hash.substr(0, 8)}${ext}`;
        const filePath = path.join(this.assetsDir, finalFilename);

        await fs.writeFile(filePath, buffer);

        // Return relative path for portability in manifest
        const relPath = path.relative(this.runDir, filePath).replace(/\\/g, '/');

        return {
            relativePath: relPath,
            absolutePath: filePath,
            filename: finalFilename,
            hash: hash,
            size: buffer.length
        };
    }

    /**
     * Save the JSON manifest or metadata.
     */
    async saveManifest(data, filename = "manifest.json") {
        if (!this.runDir) throw new Error("Run not started.");

        const filePath = path.join(this.runDir, filename);
        await fs.writeJson(filePath, data, { spaces: 2 });
        return filePath;
    }

    /**
     * Update the 'latest' pointer (could be a symlink or a JSON file).
     * We'll use a JSON file for cross-platform simplicity.
     */
    async updateLatestPointer() {
        if (!this.artistDir || !this.runId) return;

        const pointerPath = path.join(this.artistDir, "latest.json");
        await fs.writeJson(pointerPath, {
            runId: this.runId,
            runPath: this.runDir,
            lastUpdated: new Date().toISOString()
        }, { spaces: 2 });
    }
}
