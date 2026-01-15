# AutoArt Tearsheet Plugin (Node.js Prototype)

This directory contains the scaffold for migrating the Python-based Tearsheet Generator to Node.js.

## Dependencies
- **pdfjs-dist**: For parsing PDF text and basic structure.
- **canvas**: Required by pdfjs-dist in Node.js environments to handle viewport rendering and image data extraction.
- **fs-extra**: For simplified file operations.

## Migration Guide
Refer to the `nodejs_migration_plan.md` in the parent directory for the architectural breakdown.

## Next Steps
1. Run `npm install` to install dependencies.
2. Port the `extract_metadata.py` logic to a new `index.js` or `src/extractor.js`.
   - *Challenge*: Implement the "Nearest Neighbor" logic using `pdfjs-dist` item coordinates.
3. Port the `generate_tearsheets.py` logic to `src/generator.js`.
