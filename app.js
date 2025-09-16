const { jsPDF } = window.jspdf;

// --- App State ---
const appState = {
    currentStep: 1,
    decklistRaw: '',
    decklistParsed: [], // [{ quantity: 4, name: "Lightning Bolt" }]
    cardData: {}, // { "Lightning Bolt": { printings: [...], selectedPrintingId: '...' } }
    printSettings: {
        paperSize: 'letter',
        cropMarks: false,
        cutLines: false,
        blackCorners: false,
        skipBasics: false,
        printDecklist: false
    }
};

const BASIC_LANDS = ["Plains", "Island", "Swamp", "Mountain", "Forest", "Snow-Covered Plains", "Snow-Covered Island", "Snow-Covered Swamp", "Snow-Covered Mountain", "Snow-Covered Forest", "Wastes"];

// --- Navigation ---
function goToStep(step) {
    document.getElementById(`step-${appState.currentStep}`).classList.add('hidden');
    document.getElementById(`step-indicator-${appState.currentStep}`).classList.remove('active');
    
    appState.currentStep = step;
    
    const nextStepEl = document.getElementById(`step-${appState.currentStep}`);
    nextStepEl.classList.remove('hidden');
    if (appState.currentStep > 1) {
         nextStepEl.classList.add('flex');
    }
     
    document.getElementById(`step-indicator-${appState.currentStep}`).classList.add('active');

    // Trigger step-specific logic
    if (step === 3) {
        updatePrintSettingsFromUI(); // Ensure settings are fresh
        generatePreview();
    }
    if (step === 4) {
        generateExportSummary();
    }
}

// --- UI Updates & Loading ---
function showLoading(message) {
    document.getElementById('loading-message').textContent = message;
    document.getElementById('loading-overlay').classList.remove('hidden');
    document.getElementById('loading-overlay').classList.add('flex');
}

function hideLoading() {
    document.getElementById('loading-overlay').classList.add('hidden');
    document.getElementById('loading-overlay').classList.remove('flex');
}

function showAlert(message) {
    alert(message);
}

// --- Image Modal ---
function openImageModal(imageUrl, event) {
    event.stopPropagation(); // Prevents the card selection click from firing
    const modal = document.getElementById('image-modal');
    const img = document.getElementById('image-modal-img');
    img.src = imageUrl;
    modal.classList.remove('hidden');
    setTimeout(() => modal.classList.remove('opacity-0'), 10); // Fade in
}

function closeImageModal(event) {
    if(event) event.stopPropagation();
    const modal = document.getElementById('image-modal');
    modal.classList.add('opacity-0');
    setTimeout(() => modal.classList.add('hidden'), 300); // Wait for fade out
}

// --- Step 1: Decklist Processing ---
function processDecklist() {
    const input = document.getElementById('decklist-input').value.trim();
    if (!input) {
        showAlert("Please paste a decklist.");
        return;
    }
    appState.decklistRaw = input;

    try {
        const lines = input.split('\n').filter(line => line.trim() !== '');
        const parsed = [];
        const cardNameSet = new Set();
        
        const regex = /^(?:(\d+)\s?x?\s+)?(.+?)(?:\s+\(.*\)\s+\d+.*)?$/i;

        for (const line of lines) {
            const match = line.trim().match(regex);
            if (match) {
                const quantity = parseInt(match[1] || '1', 10);
                const name = match[2].trim();
                if (!cardNameSet.has(name.toLowerCase())) {
                   parsed.push({ quantity, name });
                   cardNameSet.add(name.toLowerCase());
                } else {
                    // If card already exists, sum quantities
                    const existing = parsed.find(c => c.name.toLowerCase() === name.toLowerCase());
                    if (existing) {
                        existing.quantity += quantity;
                    }
                }
            }
        }
        
        if (parsed.length === 0) {
            throw new Error("Could not parse any cards from the decklist. Ensure it follows a standard format.");
        }

        appState.decklistParsed = parsed;
        fetchAllCardData();
    } catch (error) {
        showAlert(`Error parsing decklist: ${error.message}`);
    }
}

// --- Step 2: Scryfall API & Customization ---
async function fetchAllCardData() {
    showLoading(`Fetching card data... 0/${appState.decklistParsed.length}`);
    appState.cardData = {};
    const failedCards = [];
    let count = 0;

    for (const card of appState.decklistParsed) {
        try {
            await new Promise(resolve => setTimeout(resolve, 75));

            const nameResponse = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(card.name)}`);
            if (!nameResponse.ok) {
                throw new Error(`Card not found on Scryfall (status: ${nameResponse.status})`);
            }
            const canonicalCard = await nameResponse.json();

            const printsResponse = await fetch(canonicalCard.prints_search_uri);
            if (!printsResponse.ok) throw new Error(`Could not fetch printings for ${card.name}`);
            const printsData = await printsResponse.json();
            
            const allPrints = printsData.data.filter(p => (p.image_uris || (p.card_faces && p.card_faces[0].image_uris)) && !p.promo);
            
            if (allPrints.length === 0) {
                throw new Error("No printings with available art found.");
            }

            appState.cardData[card.name] = {
                printings: allPrints.sort((a,b) => new Date(b.released_at) - new Date(a.released_at)),
                selectedPrintingId: allPrints[0]?.id
            };
            
        } catch (error) {
            console.error(`Failed to fetch data for "${card.name}":`, error);
            failedCards.push(card.name);
        } finally {
            count++;
            showLoading(`Fetching card data... ${count}/${appState.decklistParsed.length}`);
        }
    }

    appState.decklistParsed = appState.decklistParsed.filter(card => !failedCards.includes(card.name));

    hideLoading();
    if (failedCards.length > 0) {
        showAlert(`Could not find the following cards:\n\n- ${failedCards.join('\n- ')}\n\nPlease check the spelling and try again.`);
    }

    if (appState.decklistParsed.length > 0) {
        renderDeckCardList();
        if (appState.decklistParsed.length > 0) {
            renderArtSelectionFor(appState.decklistParsed[0].name);
        }
        goToStep(2);
    } else if (failedCards.length > 0) {
         goToStep(1);
    }
}

function renderDeckCardList() {
    const container = document.getElementById('deck-card-list');
    container.innerHTML = '';
    appState.decklistParsed.forEach(card => {
        const div = document.createElement('div');
        div.id = `deck-list-item-${card.name.replace(/[^\w]/g, '-')}`;
        div.className = 'p-3 rounded-md cursor-pointer hover:bg-gray-700 transition-colors';
        div.textContent = `${card.quantity}x ${card.name}`;
        div.onclick = () => renderArtSelectionFor(card.name);
        container.appendChild(div);
    });
}

function renderArtSelectionFor(cardName) {
    document.querySelectorAll('#deck-card-list > div').forEach(el => el.classList.remove('bg-blue-900'));
    const listItem = document.getElementById(`deck-list-item-${cardName.replace(/[^\w]/g, '-')}`);
    if (listItem) listItem.classList.add('bg-blue-900');

    const header = document.getElementById('art-selection-header');
    const grid = document.getElementById('art-selection-grid');
    header.textContent = `Select Art for: ${cardName}`;
    grid.innerHTML = '';

    const data = appState.cardData[cardName];
    if (!data || !data.printings) return;

    data.printings.forEach(p => {
        const div = document.createElement('div');
        div.className = 'card-art-item rounded-lg overflow-hidden cursor-pointer relative group';
        if (p.id === data.selectedPrintingId) {
            div.classList.add('selected');
        }
        const imageUrl = (p.image_uris && p.image_uris.normal) || (p.card_faces && p.card_faces[0].image_uris.normal);
        const largeImageUrl = (p.image_uris && p.image_uris.large) || (p.card_faces && p.card_faces[0].image_uris.large);
        
        div.innerHTML = `
            <img src="${imageUrl}" alt="${p.name}" loading="lazy" class="w-full h-auto">
            <div class="p-2 bg-gray-700 text-xs text-center">
                <p class="font-bold truncate">${p.set_name}</p>
                <p class="text-gray-400">${p.released_at.substring(0, 4)}</p>
            </div>
            <button onclick="openImageModal('${largeImageUrl}', event)" class="absolute top-2 right-2 p-1.5 bg-gray-900 bg-opacity-60 rounded-full text-white opacity-0 group-hover:opacity-100 hover:bg-opacity-80 transition-opacity z-10 focus:outline-none">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8zm8-3a1 1 0 00-1 1v2a1 1 0 001 1h2a1 1 0 100-2H9V5a1 1 0 00-1-1z" clip-rule="evenodd" /></svg>
            </button>
        `;
        div.onclick = () => {
            appState.cardData[cardName].selectedPrintingId = p.id;
            renderArtSelectionFor(cardName);
        };
        grid.appendChild(div);
    });
}

// --- Step 3: Layout & Preview ---
function updatePrintSettingsFromUI() {
     appState.printSettings = {
        paperSize: document.getElementById('paper-size').value,
        cropMarks: document.getElementById('crop-marks').checked,
        cutLines: document.getElementById('cut-lines').checked,
        blackCorners: document.getElementById('black-corners').checked,
        skipBasics: document.getElementById('skip-basics').checked,
        printDecklist: document.getElementById('print-decklist').checked,
    };
}

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = proxyUrl;
    });
}

async function generatePreview() {
    updatePrintSettingsFromUI();
    const canvas = document.getElementById('pdf-preview');
    const ctx = canvas.getContext('2d');
    
    const sizes = getPaperSizes();
    const paper = sizes[appState.printSettings.paperSize];
    const scale = 200 / paper.width;
    
    canvas.width = paper.width * scale;
    canvas.height = paper.height * scale;
    
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cardWidth = 63 * scale;
    const cardHeight = 88 * scale;
    const marginX = (canvas.width - (3 * cardWidth)) / 2;
    const marginY = (canvas.height - (3 * cardHeight)) / 2;

    const cardList = getFinalPrintableFaces().slice(0, 9);
    const imagePromises = cardList.map(card => loadImage(card.imageUrlNormal));
    
    try {
        const images = await Promise.all(imagePromises);
        let x = marginX;
        let y = marginY;
        images.forEach((img, i) => {
            ctx.drawImage(img, x, y, cardWidth, cardHeight);
            
            if(appState.printSettings.blackCorners) {
                drawBlackCorners(ctx, x, y, cardWidth, cardHeight, scale);
            }

            x += cardWidth;
            if ((i + 1) % 3 === 0) {
                x = marginX;
                y += cardHeight;
            }
        });
    } catch (error) {
        console.error("Failed to load images for preview:", error);
        ctx.fillStyle = '#ff0000';
        ctx.textAlign = 'center';
        ctx.fillText("Error loading preview", canvas.width / 2, canvas.height / 2);
    }

    if(appState.printSettings.cropMarks) drawCropMarks(ctx, marginX, marginY, cardWidth, cardHeight, scale);
    if(appState.printSettings.cutLines) drawCutLines(ctx, marginX, marginY, cardWidth, cardHeight, scale, canvas.width, canvas.height);
}

document.getElementById('paper-size').addEventListener('change', generatePreview);
document.getElementById('crop-marks').addEventListener('change', generatePreview);
document.getElementById('cut-lines').addEventListener('change', generatePreview);
document.getElementById('black-corners').addEventListener('change', generatePreview);
document.getElementById('skip-basics').addEventListener('change', generatePreview);
document.getElementById('print-decklist').addEventListener('change', generatePreview);

// --- Step 4: PDF Generation ---
function generateExportSummary() {
    updatePrintSettingsFromUI();
    const list = getFinalPrintableFaces();
    const totalCards = list.length;
    const totalPages = Math.ceil(totalCards / 9);

    const summaryDiv = document.getElementById('export-summary');
    summaryDiv.innerHTML = `
        <p><strong>Total Card Faces to Print:</strong> ${totalCards}</p>
        <p><strong>Estimated Pages:</strong> ${totalPages}</p>
        <p><strong>Paper Size:</strong> ${appState.printSettings.paperSize.toUpperCase()}</p>
        <p><strong>Crop Marks:</strong> ${appState.printSettings.cropMarks ? 'Yes' : 'No'}</p>
        <p><strong>Cut Lines:</strong> ${appState.printSettings.cutLines ? 'Yes' : 'No'}</p>
        <p><strong>Filled Corners:</strong> ${appState.printSettings.blackCorners ? 'Yes' : 'No'}</p>
        <p><strong>Decklist Page:</strong> ${appState.printSettings.printDecklist ? 'Yes' : 'No'}</p>
    `;
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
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
    
    const imagePromises = printableFaces.map(face => 
        fetch(`https://corsproxy.io/?${encodeURIComponent(face.imageUrlPng)}`)
            .then(res => {
                if (!res.ok) throw new Error(`Failed to fetch image: ${res.statusText}`);
                return res.blob();
            })
            .then(blobToBase64)
    );
    
    try {
        const cardImagesBase64 = await Promise.all(imagePromises);

        let cardIndex = 0;
        let pageNum = 1;

        while (cardIndex < cardImagesBase64.length) {
            if (pageNum > 1) doc.addPage();
            showLoading(`Processing page ${pageNum}...`);
            
            let x = marginX;
            let y = marginY;
            
            for (let i = 0; i < 9; i++) {
                if (cardIndex >= cardImagesBase64.length) break;
                
                const imageData = cardImagesBase64[cardIndex];
                doc.addImage(imageData, 'PNG', x, y, cardWidth, cardHeight);

                if (appState.printSettings.blackCorners) {
                    drawBlackCorners(doc, x, y, cardWidth, cardHeight, 1);
                }
                
                cardIndex++;
                x += cardWidth;
                if ((i + 1) % 3 === 0) {
                    x = marginX;
                    y += cardHeight;
                }
            }
                                
            if (appState.printSettings.cropMarks) drawCropMarks(doc, marginX, marginY, cardWidth, cardHeight, 1);
            if (appState.printSettings.cutLines) drawCutLines(doc, marginX, marginY, cardWidth, cardHeight, 1, paper.width, paper.height);

            pageNum++;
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
        console.error("Error generating PDF:", error);
        showAlert("Failed to generate PDF. One or more images could not be downloaded. Check the console for details.");
    } finally {
        hideLoading();
    }
}


// --- Helper Functions ---
function getFinalPrintableFaces() {
    let faces = [];
    appState.decklistParsed.forEach(card => {
        const skip = appState.printSettings.skipBasics && BASIC_LANDS.includes(card.name);
        if (!skip) {
            const cardInfo = appState.cardData[card.name];
            const selectedPrinting = cardInfo.printings.find(p => p.id === cardInfo.selectedPrintingId);

            if (selectedPrinting) {
                 for (let i = 0; i < card.quantity; i++) {
                    if (selectedPrinting.card_faces && selectedPrinting.card_faces.length > 1 && selectedPrinting.card_faces[0].image_uris) {
                        faces.push({ name: card.name, imageUrlNormal: selectedPrinting.card_faces[0].image_uris.normal, imageUrlPng: selectedPrinting.card_faces[0].image_uris.png });
                        faces.push({ name: card.name, imageUrlNormal: selectedPrinting.card_faces[1].image_uris.normal, imageUrlPng: selectedPrinting.card_faces[1].image_uris.png });
                    } else {
                        faces.push({ name: card.name, imageUrlNormal: selectedPrinting.image_uris.normal, imageUrlPng: selectedPrinting.image_uris.png });
                    }
                }
            }
        }
    });
    return faces;
}

function getPaperSizes() {
    // sizes in mm
    return {
        letter: { width: 215.9, height: 279.4 },
        a4: { width: 210, height: 297 },
        legal: { width: 215.9, height: 355.6 }
    };
}

function drawCropMarks(ctxOrDoc, marginX, marginY, cardW, cardH, scale) {
    const len = 5 * scale;
    const positions = [
        { x: marginX, y: marginY }, { x: marginX + cardW * 3, y: marginY },
        { x: marginX, y: marginY + cardH * 3 }, { x: marginX + cardW * 3, y: marginY + cardH * 3 },
    ];
    
    const isDoc = !!ctxOrDoc.line;
    if(isDoc) { ctxOrDoc.setDrawColor(0); ctxOrDoc.setLineWidth(0.1); } 
    else { ctxOrDoc.strokeStyle = '#000000'; ctxOrDoc.lineWidth = 0.5 * scale; }

    const line = (x1, y1, x2, y2) => isDoc ? ctxOrDoc.line(x1, y1, x2, y2) : (ctxOrDoc.beginPath(), ctxOrDoc.moveTo(x1, y1), ctxOrDoc.lineTo(x2, y2), ctxOrDoc.stroke());
    
    line(positions[0].x - len, positions[0].y, positions[0].x, positions[0].y); line(positions[0].x, positions[0].y - len, positions[0].x, positions[0].y);
    line(positions[1].x, positions[1].y, positions[1].x + len, positions[1].y); line(positions[1].x, positions[1].y - len, positions[1].x, positions[1].y);
    line(positions[2].x - len, positions[2].y, positions[2].x, positions[2].y); line(positions[2].x, positions[2].y, positions[2].x, positions[2].y + len);
    line(positions[3].x, positions[3].y, positions[3].x + len, positions[3].y); line(positions[3].x, positions[3].y, positions[3].x, positions[3].y + len);
}

function drawCutLines(ctxOrDoc, marginX, marginY, cardW, cardH, scale, paperW, paperH) {
    const isDoc = !!ctxOrDoc.line;
    if(isDoc) { ctxOrDoc.setDrawColor(200); ctxOrDoc.setLineWidth(0.1); } 
    else { ctxOrDoc.strokeStyle = '#cccccc'; ctxOrDoc.lineWidth = 0.5 * scale; }

    const line = (x1, y1, x2, y2) => isDoc ? ctxOrDoc.line(x1, y1, x2, y2) : (ctxOrDoc.beginPath(), ctxOrDoc.moveTo(x1, y1), ctxOrDoc.lineTo(x2, y2), ctxOrDoc.stroke());

    line(marginX + cardW, 0, marginX + cardW, paperH); line(marginX + cardW * 2, 0, marginX + cardW * 2, paperH);
    line(0, marginY + cardH, paperW, marginY + cardH); line(0, marginY + cardH * 2, paperW, marginY + cardH * 2);
}

function drawBlackCorners(ctxOrDoc, x, y, cardW, cardH, scale) {
    // Standard MTG corner radius is ~3mm. We use a triangle to approximate this.
    const radius = 3 * scale;
    const isDoc = !!ctxOrDoc.triangle; // Check if it's a jsPDF doc object

    if (isDoc) {
        ctxOrDoc.setFillColor(0, 0, 0);
        // Top-left
        ctxOrDoc.triangle(x, y, x + radius, y, x, y + radius, 'F');
        // Top-right
        ctxOrDoc.triangle(x + cardW, y, x + cardW - radius, y, x + cardW, y + radius, 'F');
        // Bottom-left
        ctxOrDoc.triangle(x, y + cardH, x, y + cardH - radius, x + radius, y + cardH, 'F');
        // Bottom-right
        ctxOrDoc.triangle(x + cardW, y + cardH, x + cardW - radius, y + cardH, x + cardW, y + cardH - radius, 'F');
    } else { // It's a canvas context
        ctxOrDoc.fillStyle = '#000000';
        
        // Top-left
        ctxOrDoc.beginPath();
        ctxOrDoc.moveTo(x, y);
        ctxOrDoc.lineTo(x + radius, y);
        ctxOrDoc.lineTo(x, y + radius);
        ctxOrDoc.closePath();
        ctxOrDoc.fill();

        // Top-right
        ctxOrDoc.beginPath();
        ctxOrDoc.moveTo(x + cardW, y);
        ctxOrDoc.lineTo(x + cardW - radius, y);
        ctxOrDoc.lineTo(x + cardW, y + radius);
        ctxOrDoc.closePath();
        ctxOrDoc.fill();

        // Bottom-left
        ctxOrDoc.beginPath();
        ctxOrDoc.moveTo(x, y + cardH);
        ctxOrDoc.lineTo(x, y + cardH - radius);
        ctxOrDoc.lineTo(x + radius, y + cardH);
        ctxOrDoc.closePath();
        ctxOrDoc.fill();
        
        // Bottom-right
        ctxOrDoc.beginPath();
        ctxOrDoc.moveTo(x + cardW, y + cardH);
        ctxOrDoc.lineTo(x + cardW - radius, y + cardH);
        ctxOrDoc.lineTo(x + cardW, y + cardH - radius);
        ctxOrDoc.closePath();
        ctxOrDoc.fill();
    }
}
