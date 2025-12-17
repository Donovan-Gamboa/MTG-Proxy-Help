# MTGPrint - Decklist to PDF Proxy Generator

MTGPrint is a free, open-source web utility designed to help Magic: The Gathering players easily create high-quality proxy sheets from their decklists. It fetches card data and images from the Scryfall API and generates a print-ready PDF with customizable layout options.

## Features

*   **Bulk Decklist Import:** Paste your entire decklist (MTG Arena/MTGO format supported).
*   **Art Selection:** Choose specific printings and art for every card in your deck.
*   **High-Quality Proxies:** Fetches high-resolution card images for crisp printing.
*   **Customizable Layout:**
    *   Support for Letter, A4, and Legal paper sizes.
    *   Toggle crop marks and cut lines for easy cutting.
    *   Option to fill corners with black to save ink or for aesthetic preference.
    *   Option to skip printing basic lands.
    *   Option to include a text decklist page.
*   **Live Preview:** See exactly how your PDF will look before you generate it.
*   **Responsive Design:** Works on desktop and mobile devices.
*   **Privacy Focused:** All processing happens in your browser. No deck data is sent to a backend server (other than Scryfall for card images).

## Usage

### The "No-Build" Method (Easiest)

You can run this project directly in your browser without installing any tools.

1.  Download or clone this repository.
2.  Open the `index.html` file in your web browser (Chrome, Firefox, Edge, etc.).
3.  That's it! You're ready to start printing.

### Developer Setup

If you want to modify the code or contribute, you can set up a development environment.

1.  **Prerequisites:** Ensure you have [Node.js](https://nodejs.org/) installed.
2.  **Install Dependencies:**
    ```bash
    npm install
    ```
3.  **Start Development Server:**
    This will start a local server and watch for changes to your Tailwind CSS.
    ```bash
    npm start
    ```
4.  **Build for Production:**
    This will minify the CSS for a smaller file size.
    ```bash
    npm run build
    ```

## Technologies Used

*   **HTML5 & CSS3:** Core structure and styling.
*   **JavaScript (ES6+):** Application logic.
*   **Tailwind CSS:** Utility-first CSS framework for rapid UI development.
*   **jsPDF:** Client-side PDF generation library.
*   **Scryfall API:** The best source for MTG card data and images.

## Legal & Disclaimer

**MTGPrint is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.**

This tool is intended for **personal, non-commercial use only**. It is designed to help players test decks and play casually. It should not be used to create counterfeit cards for sale or trade. Please support Wizards of the Coast and your local game store by purchasing real cards.
