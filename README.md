# MTGPrint 🃏

A simple, web-based tool for generating **print-ready Magic: The Gathering proxy sheets** from a text decklist.

---

## The Problem

For players who want to playtest decks, try out new cards, or use custom art for their cubes, creating paper proxies can be a hassle. Finding **high-quality images**, arranging them manually on a page, and formatting for print is **tedious and time-consuming**.

---

## The Solution

**MTGPrint** streamlines the entire process into a **four-step workflow**. It's designed to be **fast, intuitive, and browser-based**.  

Just **paste your decklist**, pick your favorite card art for each entry, and get a perfectly formatted **PDF ready to print**.

---

## Core Features ✨

- **Simple Decklist Input**: Paste your decklist in common formats (e.g., `4 Lightning Bolt`, `1x Black Lotus`).  
- **Comprehensive Art Selection**: Automatically fetches every official printing of a card from the **Scryfall API**, letting you pick your favorite art.  
- **Double-Faced Card Support**: Automatically detects and includes both faces of double-sided cards.  
- **Live Preview**: See a **real-time preview** of how your first page will look while adjusting settings.  
- **Customizable Print Options**:  
  - Select **Paper Size** (Letter, A4, Legal)  
  - Toggle **Crop Marks & Cut Lines**  
  - Add **Black-Filled Corners** for a professional look  
  - Optionally **skip printing basic lands**  
  - Optionally **add a final page** with your text decklist  
- **PDF Export**: Generates a **high-resolution, print-ready PDF** with perfectly centered 3x3 card grids.

---

## How to Use 🛠️

1. **Paste Decklist**  
   Copy your decklist from any source and paste it into the text box. The app will parse the quantity and card name from each line.

2. **Customize Cards**  
   For each unique card, select the version with the art you want to use. Click the **magnifying glass** to see a larger preview.

3. **Configure Layout**  
   Choose your **paper size** and toggle print options like crop marks and filled corners. The **live preview** updates instantly.

4. **Export PDF**  
   Review the summary of your print job and click **"Generate PDF"** to download the final file.

---

## Technology Stack 💻

- **Frontend**: Plain HTML5, CSS3, and modern JavaScript (ES6+)  
- **Styling**: Tailwind CSS for rapid, responsive UI  
- **PDF Generation**: jsPDF for client-side PDF creation  
- **Card Data**: Powered by the amazing **Scryfall API**

---

## Disclaimer ⚠️

**MTGPrint** is **unofficial fan content** permitted under the [Wizards of the Coast Fan Content Policy](https://magic.wizards.com/en/legal/fancontentpolicy).  

It is **not approved or endorsed** by Wizards. Portions of the materials used are property of **Wizards of the Coast LLC**.  

This tool is intended for **personal, non-commercial use only** (e.g., playtesting).

---

## License 📄

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

## Acknowledgments 🙏

A huge thank you to the team behind **Scryfall** for providing a **free, comprehensive, and easy-to-use API** for Magic: The Gathering card data.
