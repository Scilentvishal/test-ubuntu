const { chromium } = require('playwright');

module.exports = {
    generatePdf
};

async function generatePdf(html) {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "load" });
        return await page.pdf({
            format: "A4",
            printBackground: true,
        });
    } finally {
        await browser.close();
    }
}