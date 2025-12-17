/**
 * @typedef {object} ScryfallCard
 * @property {string} id
 * @property {string} name
 * @property {string} set_name
 * @property {string} released_at
 * @property {string} prints_search_uri
 * @property {object} [image_uris]
 * @property {string} [image_uris.small]
 * @property {string} [image_uris.normal]
 * @property {string} [image_uris.large]
 * @property {string} [image_uris.png]
 * @property {object[]} [card_faces]
 * @property {object} card_faces.image_uris
 */
/** @type {jsPDF} */
const { jsPDF } = window.jspdf;

// --- Constants & Global State ---
const BASIC_LANDS = ["Plains", "Island", "Swamp", "Mountain", "Forest", "Snow-Covered Plains", "Snow-Covered Island", "Snow-Covered Swamp", "Snow-Covered Mountain", "Snow-Covered Forest", "Wastes"];
const BATCH_SIZE = 75;
const CARDS_PER_PAGE = 9;

const appState = {
    currentStep: 1,
    decklistRaw: '',
    decklistParsed: [],
    cardData: {},
    printSettings: {},
    previewPage: 1,
    totalPages: 1,
};

// --- DOM Element Cache ---
const dom = {
    app: document.getElementById('app'),
    loadingOverlay: document.getElementById('loading-overlay'),
    loadingMessage: document.getElementById('loading-message'),
    imageModal: document.getElementById('image-modal'),
    imageModalImg: document.getElementById('image-modal-img'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    decklistInput: document.getElementById('decklist-input'),
    processDecklistBtn: document.getElementById('process-decklist-btn'),
    deckCardList: document.getElementById('deck-card-list'),
    artSelectionHeader: document.getElementById('art-selection-header'),
    artSelectionGrid: document.getElementById('art-selection-grid'),
    previewCanvas: document.getElementById('pdf-preview-canvas'),
    prevPageBtn: document.getElementById('prev-page-btn'),
    nextPageBtn: document.getElementById('next-page-btn'),
    pageIndicator: document.getElementById('page-indicator'),
    exportSummary: document.getElementById('export-summary'),
    settingsForm: document.getElementById('settings-form'),
    backToStep1Btn: document.getElementById('back-to-step1-btn'),
    goToStep3Btn: document.getElementById('go-to-step3-btn'),
    backToStep2Btn: document.getElementById('back-to-step2-btn'),
    goToStep4Btn: document.getElementById('go-to-step4-btn'),
    backToStep3Btn: document.getElementById('back-to-step3-btn'),
    generatePdfBtn: document.getElementById('generate-pdf-btn')
};

// --- Event Listeners ---
function initializeEventListeners() {
    if (dom.processDecklistBtn) dom.processDecklistBtn.addEventListener('click', processDecklist);
    if (dom.backToStep1Btn) dom.backToStep1Btn.addEventListener('click', () => goToStep(1));
    if (dom.goToStep3Btn) dom.goToStep3Btn.addEventListener('click', () => goToStep(3));
    if (dom.backToStep2Btn) dom.backToStep2Btn.addEventListener('click', () => goToStep(2));
    if (dom.goToStep4Btn) dom.goToStep4Btn.addEventListener('click', () => goToStep(4));
    if (dom.backToStep3Btn) dom.backToStep3Btn.addEventListener('click', () => goToStep(3));
    if (dom.generatePdfBtn) dom.generatePdfBtn.addEventListener('click', generatePdf);
    if (dom.imageModal) dom.imageModal.addEventListener('click', () => closeImageModal());
    if (dom.closeModalBtn) dom.closeModalBtn.addEventListener('click', (e) => closeImageModal(e));
    if (dom.settingsForm) dom.settingsForm.addEventListener('change', generatePreview);
    if (dom.prevPageBtn) dom.prevPageBtn.addEventListener('click', () => {
        if (appState.previewPage > 1) {
            appState.previewPage--;
            renderCurrentPreviewPage().catch(console.error);
        }
    });
    if (dom.nextPageBtn) dom.nextPageBtn.addEventListener('click', () => {
        if (appState.previewPage < appState.totalPages) {
            appState.previewPage++;
            renderCurrentPreviewPage().catch(console.error);
        }
    });
}

// --- Navigation ---
function goToStep(step) {
    dom.app.querySelector(`#step-${appState.currentStep}`).classList.add('hidden');
    dom.app.querySelector(`#step-indicator-${appState.currentStep}`).classList.remove('active');
    
    appState.currentStep = step;
    
    const nextStepEl = dom.app.querySelector(`#step-${appState.currentStep}`);
    nextStepEl.classList.remove('hidden');
    nextStepEl.classList.add('flex');
     
    dom.app.querySelector(`#step-indicator-${appState.currentStep}`).classList.add('active');

    if (step === 2 && appState.decklistParsed.length > 0) {
        renderArtSelectionFor(appState.decklistParsed[0].name);
    }
    if (step === 3) {
        generatePreview();
    } else if (step === 4) {
        generateExportSummary();
    }
}

// --- UI Updates ---
function showLoading(message) {
    dom.loadingMessage.textContent = message;
    dom.loadingOverlay.classList.remove('hidden');
    dom.loadingOverlay.classList.add('flex');
}

function hideLoading() {
    dom.loadingOverlay.classList.add('hidden');
    dom.loadingOverlay.classList.remove('flex');
}

function showAlert(message) {
    alert(message);
}

// --- Image Modal ---
function openImageModal(imageUrl, event) {
    event.stopPropagation();
    dom.imageModalImg.src = imageUrl;
    dom.imageModal.classList.remove('hidden');
    setTimeout(() => dom.imageModal.classList.remove('opacity-0'), 10);
}

function closeImageModal(event) {
    if (event) event.stopPropagation();
    dom.imageModal.classList.add('opacity-0');
    setTimeout(() => dom.imageModal.classList.add('hidden'), 300);
}

// --- Step 1: Decklist Processing ---
function processDecklist() {
    const input = dom.decklistInput.value.trim();
    if (!input) return showAlert("Please paste a decklist.");
    
    appState.decklistRaw = input;
    try {
        appState.decklistParsed = parseDecklist(input);
        fetchAllCardData().catch(console.error);
    } catch (error) {
        showAlert(`Error parsing decklist: ${error.message}`);
    }
}

function parseDecklist(rawDecklist) {
    const lines = rawDecklist.split('\n').filter(line => line.trim() !== '');
    const parsed = new Map();
    const regex = /^(?:(\d+)\s?x?\s+)?(.+?)(?:\s+\(.*\).*)?$/i;

    for (const line of lines) {
        const match = line.trim().match(regex);
        if (match) {
            const quantity = parseInt(match[1] || '1', 10);
            const name = match[2].trim();
            const lowerCaseName = name.toLowerCase();
            if (parsed.has(lowerCaseName)) {
                parsed.get(lowerCaseName).quantity += quantity;
            } else {
                parsed.set(lowerCaseName, { quantity, name });
            }
        }
    }

    if (parsed.size === 0) {
        throw new Error("Could not parse any cards. Ensure it follows a standard format.");
    }
    return Array.from(parsed.values());
}

// --- Step 2: Scryfall API & Customization ---
async function fetchAllCardData() {
    showLoading('Fetching bulk card data...');
    appState.cardData = {};
    
    const identifiers = appState.decklistParsed.map(card => ({ name: card.name }));
    const batches = [];
    for (let i = 0; i < identifiers.length; i += BATCH_SIZE) {
        batches.push(identifiers.slice(i, i + BATCH_SIZE));
    }

    try {
        const responses = await Promise.all(batches.map((batch, i) => {
            showLoading(`Fetching batch ${i + 1} of ${batches.length}...`);
            return fetch('https://api.scryfall.com/cards/collection', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifiers: batch })
            }).then(res => res.ok ? res.json() : Promise.reject(new Error(`Scryfall API Error (Batch ${i+1}): ${res.status}`)));
        }));

        const allFoundCards = responses.flatMap(res => res.data);
        
        await Promise.all(allFoundCards.map(async (card) => {
            const printsResponse = await fetch(card.prints_search_uri);
            const printsData = printsResponse.ok ? await printsResponse.json() : { data: [card] };
            appState.cardData[card.name] = {
                printings: printsData.data.filter(p => p.image_uris || p.card_faces),
                selectedPrintingId: card.id
            };
        }));
        
        hideLoading();
        renderDeckCardList();
        goToStep(2);
    } catch (error) {
        showAlert("Error fetching card data: " + error.message);
        hideLoading();
    }
}

function renderDeckCardList() {
    dom.deckCardList.innerHTML = '';
    appState.decklistParsed.forEach(card => {
        if (appState.cardData[card.name]) {
            const div = document.createElement('div');
            div.id = `deck-list-item-${card.name.replace(/\W/g, '-')}`;
            div.className = 'p-3 rounded-md cursor-pointer hover:bg-gray-700 transition-colors';
            div.textContent = `${card.quantity}x ${card.name}`;
            div.onclick = () => renderArtSelectionFor(card.name);
            dom.deckCardList.appendChild(div);
        }
    });
}

/**
 * @param {string} cardName
 */
function renderArtSelectionFor(cardName) {
    document.querySelectorAll('#deck-card-list > div').forEach(el => el.classList.remove('bg-blue-900'));
    dom.app.querySelector(`#deck-list-item-${cardName.replace(/\W/g, '-')}`)?.classList.add('bg-blue-900');

    dom.artSelectionHeader.textContent = `Select Art for: ${cardName}`;
    dom.artSelectionGrid.innerHTML = '';

    const data = appState.cardData[cardName];
    if (!data?.printings) return;

    data.printings.forEach(p => {
        const imageUrl = (p.image_uris?.normal) || (p.card_faces?.[0].image_uris.normal);
        const largeImageUrl = (p.image_uris?.large) || (p.card_faces?.[0].image_uris.large);
        if (!imageUrl) return;

        const div = document.createElement('div');
        div.className = `card-art-item rounded-lg overflow-hidden cursor-pointer relative group ${p.id === data.selectedPrintingId ? 'selected' : ''}`;
        div.innerHTML = `
            <img src="${imageUrl}" alt="${p.name}" loading="lazy" class="w-full">
            <div class="p-2 bg-gray-700 text-xs text-center">
                <p class="font-bold truncate">${p.set_name}</p>
                <p class="text-gray-400">${p.released_at.substring(0, 4)}</p>
            </div>
        `;
        const button = document.createElement('button');
        button.className = "absolute top-2 right-2 p-1.5 bg-gray-900 bg-opacity-60 rounded-full text-white opacity-0 group-hover:opacity-100 hover:bg-opacity-80 transition-opacity z-10 focus:outline-none";
        button.setAttribute('aria-label', 'Enlarge image');
        button.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8zm8-3a1 1 0 00-1 1v2a1 1 0 001 1h2a1 1 0 100-2H9V5a1 1 0 00-1-1z" clip-rule="evenodd" /></svg>`;
        button.onclick = (event) => openImageModal(largeImageUrl, event);
        
        div.appendChild(button);
        div.onclick = () => {
            appState.cardData[cardName].selectedPrintingId = p.id;
            renderArtSelectionFor(cardName);
        };
        dom.artSelectionGrid.appendChild(div);
    });
}

// --- Step 3: Layout & Preview ---
function updatePrintSettingsFromUI() {
    const formData = new FormData(dom.settingsForm);
    appState.printSettings = Object.fromEntries(formData.entries());
    appState.printSettings.cropMarks = !!appState.printSettings.cropMarks;
    appState.printSettings.cutLines = !!appState.printSettings.cutLines;
    appState.printSettings.blackCorners = !!appState.printSettings.blackCorners;
    appState.printSettings.skipBasics = !!appState.printSettings.skipBasics;
    appState.printSettings.printDecklist = !!appState.printSettings.printDecklist;
}

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load image: ${url.substring(0, 50)}...`));
        img.src = proxyUrl;
    });
}

function generatePreview() {
    updatePrintSettingsFromUI();
    appState.previewPage = 1;
    const allCards = getFinalPrintableFaces();
    appState.totalPages = Math.ceil(allCards.length / CARDS_PER_PAGE) || 1;
    renderCurrentPreviewPage().catch(console.error);
}

async function renderCurrentPreviewPage() {
    const allCards = getFinalPrintableFaces();
    const start = (appState.previewPage - 1) * CARDS_PER_PAGE;
    const end = start + CARDS_PER_PAGE;
    const pageCards = allCards.slice(start, end);

    const sizes = getPaperSizes();
    const paper = sizes[appState.printSettings.paperSize];
    
    await renderPage(dom.previewCanvas, pageCards, paper);
    updatePaginationControls();
}

function updatePaginationControls() {
    dom.pageIndicator.textContent = `Page ${appState.previewPage} of ${appState.totalPages}`;
    dom.prevPageBtn.disabled = appState.previewPage <= 1;
    dom.nextPageBtn.disabled = appState.previewPage >= appState.totalPages;
}

async function renderPage(canvas, pageCards, paper) {
    const ctx = canvas.getContext('2d');
    const internalScale = 3;
    canvas.width = paper.width * internalScale;
    canvas.height = paper.height * internalScale;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    ctx.scale(internalScale, internalScale);

    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, paper.width, paper.height);

    if (pageCards.length === 0) {
        ctx.fillStyle = '#666';
        ctx.textAlign = 'center';
        ctx.font = '8px Inter, sans-serif';
        ctx.fillText("Add cards to see preview", paper.width / 2, paper.height / 2);
        return;
    }

    const cardWidth = 63;
    const cardHeight = 88;
    const marginX = (paper.width - (3 * cardWidth)) / 2;
    const marginY = (paper.height - (3 * cardHeight)) / 2;

    const imagePromises = pageCards.map(card => loadImage(card.imageUrlNormal));
    
    try {
        const images = await Promise.all(imagePromises);
        images.forEach((img, i) => {
            const x = marginX + (i % 3) * cardWidth;
            const y = marginY + Math.floor(i / 3) * cardHeight;
            ctx.drawImage(img, x, y, cardWidth, cardHeight);
            if (appState.printSettings.blackCorners) drawBlackCorners(ctx, x, y, cardWidth, cardHeight);
        });
    } catch (error) {
        console.error("Preview render failed:", error);
    }

    if (appState.printSettings.cropMarks) drawCropMarks(ctx, marginX, marginY, cardWidth, cardHeight);
    if (appState.printSettings.cutLines) drawCutLines(ctx, marginX, marginY, cardWidth, cardHeight, paper.width, paper.height);
}

// --- Step 4: PDF Generation ---
function generateExportSummary() {
    updatePrintSettingsFromUI();
    const list = getFinalPrintableFaces();
    const totalCards = list.length;
    const totalPages = Math.ceil(totalCards / CARDS_PER_PAGE) || 1;

    dom.exportSummary.innerHTML = `
        <p><strong>Total Card Faces to Print:</strong> ${totalCards}</p>
        <p><strong>Estimated Pages:</strong> ${totalPages}</p>
        <p><strong>Paper Size:</strong> ${appState.printSettings.paperSize.toUpperCase()}</p>
        <p><strong>Crop Marks:</strong> ${appState.printSettings.cropMarks ? 'Yes' : 'No'}</p>
        <p><strong>Cut Lines:</strong> ${appState.printSettings.cutLines ? 'Yes' : 'No'}</p>
        <p><strong>Filled Corners:</strong> ${appState.printSettings.blackCorners ? 'Yes' : 'No'}</p>
        <p><strong>Decklist Page:</strong> ${appState.printSettings.printDecklist ? 'Yes' : 'No'}</p>
    `;
}

async function generatePdf() {
    showLoading("Generating PDF... This may take a moment.");
    
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: appState.printSettings.paperSize });
    const sizes = getPaperSizes();
    const paper = sizes[appState.printSettings.paperSize];
    const cardWidth = 63;
    const cardHeight = 88;
    const marginX = (paper.width - (3 * cardWidth)) / 2;
    const marginY = (paper.height - (3 * cardHeight)) / 2;

    const printableFaces = getFinalPrintableFaces();
    showLoading(`Downloading ${printableFaces.length} images...`);
    
    try {
        const cardImagesBase64 = await Promise.all(printableFaces.map(face => 
            fetch(`https://corsproxy.io/?${encodeURIComponent(face.imageUrlPng)}`)
                .then(res => res.ok ? res.blob() : Promise.reject(new Error(`Failed to fetch ${face.name}`)))
                .then(blobToBase64)
        ));

        for (let i = 0; i < cardImagesBase64.length; i += CARDS_PER_PAGE) {
            if (i > 0) doc.addPage();
            showLoading(`Processing page ${Math.floor(i / CARDS_PER_PAGE) + 1}...`);
            const pageImages = cardImagesBase64.slice(i, i + CARDS_PER_PAGE);
            
            pageImages.forEach((imageData, j) => {
                const x = marginX + (j % 3) * cardWidth;
                const y = marginY + Math.floor(j / 3) * cardHeight;
                doc.addImage(imageData, 'PNG', x, y, cardWidth, cardHeight);
                if (appState.printSettings.blackCorners) drawBlackCorners(doc, x, y, cardWidth, cardHeight);
            });

            if (appState.printSettings.cropMarks) drawCropMarks(doc, marginX, marginY, cardWidth, cardHeight);
            if (appState.printSettings.cutLines) drawCutLines(doc, marginX, marginY, cardWidth, cardHeight, paper.width, paper.height);
        }
        
        if (appState.printSettings.printDecklist) {
            doc.addPage();
            doc.setFontSize(12);
            doc.setTextColor(0);
            doc.text("Decklist", 10, 15);
            doc.setFontSize(10);
            doc.text(appState.decklistRaw, 10, 25);
        }

        doc.save('mtgprint-proxies.pdf');
    } catch (error) {
        showAlert(`Failed to generate PDF: ${error.message}`);
    } finally {
        hideLoading();
    }
}

// --- Helper Functions ---
function getFinalPrintableFaces() {
    return appState.decklistParsed.flatMap(card => {
        if (appState.printSettings.skipBasics && BASIC_LANDS.includes(card.name)) return [];
        
        const cardInfo = appState.cardData[card.name];
        if (!cardInfo) return [];

        const selectedPrinting = cardInfo.printings.find(p => p.id === cardInfo.selectedPrintingId);
        if (!selectedPrinting) return [];

        const faces = [];
        const createFace = (uri) => ({ name: card.name, imageUrlNormal: uri.normal, imageUrlPng: uri.png });

        for (let i = 0; i < card.quantity; i++) {
            if (selectedPrinting.card_faces?.length > 1 && selectedPrinting.card_faces[0].image_uris) {
                faces.push(createFace(selectedPrinting.card_faces[0].image_uris));
                faces.push(createFace(selectedPrinting.card_faces[1].image_uris));
            } else if (selectedPrinting.image_uris) {
                faces.push(createFace(selectedPrinting.image_uris));
            }
        }
        return faces;
    });
}

function getPaperSizes() {
    return {
        letter: { width: 215.9, height: 279.4 },
        a4: { width: 210, height: 297 },
        legal: { width: 215.9, height: 355.6 }
    };
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function drawLine(ctxOrDoc, x1, y1, x2, y2) {
    if (ctxOrDoc.line) { // jsPDF
        ctxOrDoc.line(x1, y1, x2, y2);
    } else { // Canvas
        ctxOrDoc.beginPath();
        ctxOrDoc.moveTo(x1, y1);
        ctxOrDoc.lineTo(x2, y2);
        ctxOrDoc.stroke();
    }
}

function drawCropMarks(ctxOrDoc, marginX, marginY, cardW, cardH) {
    const len = 5;
    const gridW = cardW * 3;
    const gridH = cardH * 3;
    
    const isDoc = !!ctxOrDoc.line;
    if (isDoc) { 
        ctxOrDoc.setDrawColor(0); 
        ctxOrDoc.setLineWidth(0.1); 
    } else { 
        ctxOrDoc.strokeStyle = '#000'; 
        ctxOrDoc.lineWidth = 0.2; 
    }

    // Top-Left
    drawLine(ctxOrDoc, marginX - len, marginY, marginX, marginY);
    drawLine(ctxOrDoc, marginX, marginY - len, marginX, marginY);

    // Top-Right
    drawLine(ctxOrDoc, marginX + gridW, marginY, marginX + gridW + len, marginY);
    drawLine(ctxOrDoc, marginX + gridW, marginY - len, marginX + gridW, marginY);

    // Bottom-Left
    drawLine(ctxOrDoc, marginX - len, marginY + gridH, marginX, marginY + gridH);
    drawLine(ctxOrDoc, marginX, marginY + gridH, marginX, marginY + gridH + len);

    // Bottom-Right
    drawLine(ctxOrDoc, marginX + gridW, marginY + gridH, marginX + gridW + len, marginY + gridH);
    drawLine(ctxOrDoc, marginX + gridW, marginY + gridH, marginX + gridW, marginY + gridH + len);
}

function drawCutLines(ctxOrDoc, marginX, marginY, cardW, cardH, paperW, paperH) {
    const isDoc = !!ctxOrDoc.line;
    if(isDoc) { ctxOrDoc.setDrawColor(200); ctxOrDoc.setLineWidth(0.1); } 
    else { ctxOrDoc.strokeStyle = '#cccccc'; ctxOrDoc.lineWidth = 0.5; }

    drawLine(ctxOrDoc, marginX + cardW, 0, marginX + cardW, paperH);
    drawLine(ctxOrDoc, marginX + cardW * 2, 0, marginX + cardW * 2, paperH);
    drawLine(ctxOrDoc, 0, marginY + cardH, paperW, marginY + cardH);
    drawLine(ctxOrDoc, 0, marginY + cardH * 2, paperW, marginY + cardH * 2);
}

function drawBlackCorners(ctxOrDoc, x, y, cardW, cardH) {
    const radius = 3;
    const isDoc = !!ctxOrDoc.triangle;

    if (isDoc) {
        ctxOrDoc.setFillColor(0, 0, 0);
        ctxOrDoc.triangle(x, y, x + radius, y, x, y + radius, 'F');
        ctxOrDoc.triangle(x + cardW, y, x + cardW - radius, y, x + cardW, y + radius, 'F');
        ctxOrDoc.triangle(x, y + cardH, x, y + cardH - radius, x + radius, y + cardH, 'F');
        ctxOrDoc.triangle(x + cardW, y + cardH, x + cardW - radius, y + cardH, x + cardW, y + cardH - radius, 'F');
    } else {
        ctxOrDoc.fillStyle = '#000000';
        const drawTriangle = (p1, p2, p3) => {
            ctxOrDoc.beginPath();
            ctxOrDoc.moveTo(p1.x, p1.y);
            ctxOrDoc.lineTo(p2.x, p2.y);
            ctxOrDoc.lineTo(p3.x, p3.y);
            ctxOrDoc.closePath();
            ctxOrDoc.fill();
        };
        drawTriangle({x, y}, {x: x + radius, y}, {x, y: y + radius});
        drawTriangle({x: x + cardW, y}, {x: x + cardW - radius, y}, {x: x + cardW, y: y + radius});
        drawTriangle({x, y: y + cardH}, {x, y: y + cardH - radius}, {x: x + radius, y: y + cardH});
        drawTriangle({x: x + cardW, y: y + cardH}, {x: x + cardW - radius, y: y + cardH}, {x: x + cardW, y: y + cardH - radius});
    }
}

// --- App Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    goToStep(1); // Start at step 1
});
