
/**
 * Tearsheet Interactive Logic
 * Handles: content editing, image deletion/reflow, overflow checking, and saving.
 */

document.addEventListener('DOMContentLoaded', () => {
    initInteractivity();
    updateLayout(); // Initial overflow check

    // Re-check layout on window resize or page size change
    window.addEventListener('resize', updateLayout);
});

function crawlUrl() {
    const url = document.getElementById('artist-url').value;
    if (!url) return;
    alert(`Crawler Prototype: \nWould now fetch data from: ${url}\n(Requires Node.js backend integration)`);
    // In the real Node.js app, this would fetch(API_ENDPOINT, { body: { url } })
}

function initInteractivity() {
    // 1. Setup Delete Buttons for ALL major elements
    const deletableSelectors = [
        '.header-section',
        '.artist-identity',
        '.contact-info',
        '.bio-section',
        '.artwork-item'
    ];

    deletableSelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(item => {
            // Add hover class
            item.classList.add('deletable');

            // Create X button if not exists
            if (!item.querySelector('.delete-btn')) {
                const btn = document.createElement('button');
                btn.className = 'delete-btn';
                btn.innerHTML = '×';
                btn.title = 'Remove Item';
                btn.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation(); // Prevent triggering edits
                    removeItem(item);
                };
                item.appendChild(btn);
            }
        });
    });

    // 2. Setup Editable Text Saving (Optional: just visual for now, "Save" handles persistence)
    // We rely on contenteditable attributes acting natively.

    // 3. Trigger Layout Update on Text Change (Reflow)
    const debounceUpdate = debounce(() => updateLayout(), 300);

    document.querySelectorAll('[contenteditable="true"]').forEach(el => {
        el.addEventListener('input', debounceUpdate);
    });
    // 4. Initialize Drag and Drop
    initDragAndDrop();
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function removeItem(item) {
    item.remove();
    updateLayout();
}

// --- Drag and Drop Logic ---
function initDragAndDrop() {
    const items = document.querySelectorAll('.artwork-item');
    const container = document.querySelector('.gallery-grid');

    items.forEach(item => {
        item.setAttribute('draggable', true);

        item.addEventListener('dragstart', (e) => {
            e.dataTransfer.effectAllowed = 'move';
            item.classList.add('dragging');
        });

        item.addEventListener('dragend', () => {
            item.classList.remove('dragging');
            updateLayout(); // Reflow after drop
        });
    });

    container.addEventListener('dragover', (e) => {
        e.preventDefault();
        const afterElement = getDragAfterElement(container, e.clientY, e.clientX);
        const draggable = document.querySelector('.dragging');
        if (afterElement == null) {
            container.appendChild(draggable);
        } else {
            container.insertBefore(draggable, afterElement);
        }
    });
}

function getDragAfterElement(container, y, x) {
    const draggableElements = [...container.querySelectorAll('.artwork-item:not(.dragging)')];

    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        // Simple distance check - closest center
        const offsetX = x - (box.left + box.width / 2);
        const offsetY = y - (box.top + box.height / 2);
        const dist = Math.sqrt(offsetX * offsetX + offsetY * offsetY);

        if (closest === null || dist < closest.dist) {
            return { offset: dist, element: child, dist: dist }; // Store dist for comparison
        } else {
            return closest;
        }
    }, null).element;
}

// --- Layout Logic ---

/**
 * Checks which items fit within the printed page height and hides the rest.
 */
function updateLayout() {
    const container = document.querySelector('.tearsheet-container');
    const gallery = document.querySelector('.gallery-grid');
    const items = Array.from(gallery.children);

    // Wait for layout paint?
    // Using requestAnimationFrame to ensure DOM operations settled?

    // Reset Visibility
    items.forEach(item => {
        item.style.display = '';
        item.classList.remove('culled');
    });

    const containerRect = container.getBoundingClientRect();
    const limitBottom = containerRect.bottom;
    const threshold = limitBottom - 10; // 10px buffer

    items.forEach(item => {
        const rect = item.getBoundingClientRect();
        if (rect.bottom > threshold || rect.top > threshold) {
            item.classList.add('culled');
            item.style.display = 'none';
        }
    });

    updateCount();
}

function updateCount() {
    const total = document.querySelectorAll('.artwork-item').length;
    const visible = document.querySelectorAll('.artwork-item:not(.culled)').length;
    console.log(`Showing ${visible} of ${total} images`);
}

/**
 * Generates a clean HTML file of the current state for download.
 */
function saveChanges() {
    // We want the current state (classes, order) but maybe cleanup dragging artifacts?
    // They are cleaned on dragend.
    const htmlContent = document.documentElement.outerHTML;
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = document.title + '_edited.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function updatePageSize() {
    const size = document.getElementById('page-size').value;
    let style = document.getElementById('page-style');
    if (!style) {
        style = document.createElement('style');
        style.id = 'page-style';
        document.head.appendChild(style);
    }

    let css = '';
    switch (size) {
        case 'legal-landscape': css = '@page { size: 14in 8.5in; margin: 0.5in; }'; break;
        case 'letter-landscape': css = '@page { size: 11in 8.5in; margin: 0.5in; }'; break;
        case 'a3-landscape': css = '@page { size: 420mm 297mm; margin: 15mm; }'; break;
        case 'a4-landscape': css = '@page { size: 297mm 210mm; margin: 10mm; }'; break;
    }

    style.innerHTML = css;

    const container = document.querySelector('.tearsheet-container');
    switch (size) {
        case 'legal-landscape': container.style.aspectRatio = "14 / 8.5"; break;
        case 'letter-landscape': container.style.aspectRatio = "11 / 8.5"; break;
        case 'a3-landscape': container.style.aspectRatio = "420 / 297"; break;
        case 'a4-landscape': container.style.aspectRatio = "297 / 210"; break;
    }
    updateLayout();
}

function initSidebarControl() {
    const old = document.getElementById('print-controls');
    if (old) old.remove();

    const sidebar = document.createElement('div');
    sidebar.id = 'tearsheet-sidebar';
    sidebar.innerHTML = `
        <h3>Tearsheet Controls</h3>
        
        <div class="control-group">
            <label><strong>Artist URL</strong></label>
            <div style="display:flex; gap:5px;">
                <input type="text" id="artist-url" placeholder="https://..." style="width:100%; padding:8px; border-radius:4px; border:none; background:#444; color:white;">
                <button onclick="crawlUrl()" style="padding:8px; background:#555; border:none; border-radius:4px; color:white; cursor:pointer;" title="Fetch Data">🔍</button>
            </div>
            <small style="color:#888; font-size:8pt; margin-top:4px;">Enter URL to fetch Bio & Context</small>
        </div>

        <div class="control-group">
            <label><strong>Print Target</strong></label>
            <select id="page-size" onchange="updatePageSize()">
                <option value="legal-landscape">Legal (8.5x14)</option>
                <option value="letter-landscape">Letter (8.5x11)</option>
                <option value="a3-landscape">A3</option>
                <option value="a4-landscape">A4</option>
            </select>
        </div>

        <div class="control-group">
            <label><strong>Layout Mode</strong></label>
            <div class="layout-options">
                <button onclick="setLayout('grid')" class="active" id="btn-layout-grid">Grid</button>
                <button onclick="setLayout('hero')" id="btn-layout-hero">Hero</button>
                <button onclick="setLayout('columns')" id="btn-layout-columns">Columns</button>
                <button onclick="setLayout('mosaic')" id="btn-layout-mosaic" title="Random Sizes">Mosaic</button>
            </div>
        </div>

        <div class="control-group actions">
            <button onclick="saveChanges()" class="primary">Download HTML</button>
            <button onclick="window.print()">Print / PDF</button>
        </div>
    `;
    document.body.appendChild(sidebar);
    setLayout('grid');
    initDragAndDrop(); // Re-init listeners on new items (if any, but usually static)
}

function setLayout(mode) {
    const container = document.querySelector('.tearsheet-container');

    // Reset classes
    container.classList.remove('layout-hero', 'layout-columns', 'layout-mosaic');

    // Update Buttons
    document.querySelectorAll('.layout-options button').forEach(b => b.classList.remove('active'));
    document.getElementById(`btn-layout-${mode}`).classList.add('active');

    // Remove old spans if exists from Mosaic
    document.querySelectorAll('.artwork-item').forEach(item => {
        item.classList.remove('span-col-2', 'span-row-2');
    });

    if (mode === 'hero') {
        container.classList.add('layout-hero');
    } else if (mode === 'columns') {
        container.classList.add('layout-columns');
    } else if (mode === 'mosaic') {
        container.classList.add('layout-mosaic');
        setMosaicLayout();
    }

    setTimeout(updateLayout, 50);
}

function setMosaicLayout() {
    const items = document.querySelectorAll('.artwork-item');
    items.forEach(item => {
        const rand = Math.random();
        // 70% Normal, 20% Wide, 10% Large
        if (rand > 0.9) {
            item.classList.add('span-col-2', 'span-row-2');
        } else if (rand > 0.7) {
            item.classList.add('span-col-2');
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(initSidebarControl, 100);
});
