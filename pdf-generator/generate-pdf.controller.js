const express = require("express");
const router = express.Router();
const authorize = require("../_middleware/authorize");
const pdfService = require("./generate-pdf.service");

router.post("/", authorize(), generatePdf);

async function generatePdf(req, res, next) {
    try {
        const { html } = req.body;
        
        if (!html) {
            return res.status(400).json({ error: "Missing HTML content" });
        }

        const pdfBuffer = await pdfService.generatePdf(html);
        
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "attachment; filename=document.pdf");
        res.send(pdfBuffer);
    } catch (error) {
        console.error("Error generating PDF:", error);
        next(error);
    }
}

module.exports = router;