
import path from 'path';

export default {
    /**
     * Input Directories ("Watch Folders")
     * Where to look for artist_metadata.json and PDF extractions.
     * The script will look for metadataFile in these directories in order.
     */
    inputDirs: [
        path.resolve('../'), // Parent directory (EOI Submissions root)
        path.resolve('./')   // Current directory fallback
    ],

    /**
     * Output Directory
     * Where generated tearsheets are saved.
     */
    outputDir: path.resolve('./generated_tearsheets'),

    /**
     * Images Directory
     * Where scraped images are stored.
     */
    imagesDir: path.resolve('./_extracted_images'),

    /**
     * Resources Directory
     * Where tearsheet.css and tearsheet.js live.
     */
    resourcesDir: path.resolve('./resources'),

    /**
     * Metadata Filename
     */
    metadataFile: 'artist_metadata.json'
};
