require("./instrument.js");
require("rootpath")();
const express = require("express");
const app = express();
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const errorHandler = require("./_middleware/error-handler");
const startScheduler = require("./Scheduler/scheduler");
const puppeteer = require('puppeteer');
const Sentry = require("@sentry/node");

app.use(bodyParser.json({ limit: "10mb" })); // Increase JSON payload size limit
app.use(bodyParser.urlencoded({ extended: true, limit: "10mb" })); // Increase URL-encoded payload limit
app.use(cookieParser());


// allow cors requests from any origin and with credentials
app.use(
  cors({
    origin: (origin, callback) => {
      const allowedOrigins = [
        "http://localhost:3000",
        "https://app.verifyme.ai",
        "http://localhost:3001",
      ];
      if (allowedOrigins.indexOf(origin) !== -1 || !origin) {
        callback(null, true); // Allow the origin
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true, // Allow cookies with the requests
  })
);
app.get("/", (req, res) => {
  return res.status(200).json({ message: "File not found." });
});
// api routes
app.use("/team", require("./accounts/team.controller"));
app.use("/crime", require("./crime_check/crime.controller"));
app.use(
  "/credit-usage",
  require("./creditUsageHistory/creditUsageHistory.controller")
);
app.use(
  "/full-verification",
  require("./allinone_verification/bgvBasicDetail.controller")
);
app.use("/contact", require("./contact/contact.controller"));
app.use("/generate-pdf", require("./pdf-generator/generate-pdf.controller"));
// app.use("/users", require("./users/users.controller"));
app.use("/accounts", require("./accounts/accounts.controller"));
app.use("/operations", require("./operations/operations.controller"));
app.use(
  "/bulk-pan-to-udyam",
  require("./bulk_pan_to_udyam/bulk_pan_to_udyam.controller")
);
app.use(
  "/mobile-to-bulk-udyam",
  require("./mobile_to_bulk_udyam/mobile_to_bulk_udyam.controller")
);
app.use("/orders", require("./orders/orders.controller"));
app.use("/identity", require("./identity_verification/identity.controller"));
app.use("/universal", require("./identity_verification/universal.controller"));
app.use("/pricing", require("./pricing/pricing.controller"));
app.use("/notification", require("./notification/notification.controller"));
app.use("/full-vehicle-background-check", require("./fullVehicleBackgroundCheck/fullVehicleBackgroundCheck.controller"));
app.use("/company-data-download", require("./CompanyDataDownload/CompanyDataDownload.controller"));
app.use("/reports", require("./recent_reports/recent_reports.controller"));
// swagger docs route
app.use("/api-docs", require("./_helpers/swagger"));

startScheduler();
app.get("/download/:filename", (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, "generated_files", filename);

  // Check if the file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File not found." });
  }

  // Send the file as a downloadable attachment
  res.download(filePath, filename, (err) => {
    if (err) {
      console.error("Error downloading file:", err);
    }
  });
});

app.post('/generate-pdf', async (req, res) => {
  let browser;
  try {
    const { html, options = {}, fileName = 'document.pdf' } = req.body;

    if (!html) {
      return res.status(400).json({ error: 'HTML content is required' });
    }

    // Launch browser with additional stability options for server environments
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--single-process',
        '--no-zygote',
        '--disable-web-security'
      ],
      timeout: 30000 // 30 second timeout
    });

    const page = await browser.newPage();

    // Set the HTML content
    await page.setContent(html, {
      waitUntil: 'networkidle0' // Wait for all resources to load
    });

    // Wait a bit for any dynamic content to render
    await page.waitForTimeout(1000);

    // Generate PDF with options
    const pdfBuffer = await page.pdf({
      format: options.format || 'A4',
      printBackground: options.printBackground !== false,
      margin: options.margin || {
        top: '40px',
        bottom: '40px',
        left: '20px',
        right: '20px'
      },
      ...options
    });

    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
    res.send(pdfBuffer);

  } catch (error) {
    console.error('PDF generation error:', error);

    // Specific error handling for missing browser
    if (error.message.includes('Could not find browser') ||
      error.message.includes('chromium') ||
      error.message.includes('browser')) {

      return res.status(500).json({
        error: 'PDF generation service unavailable',
        details: 'Browser dependencies not installed. Please run: npm install puppeteer',
        code: 'BROWSER_NOT_INSTALLED'
      });
    }

    res.status(500).json({
      error: 'Failed to generate PDF',
      details: 'Failed to generate PDF' + error.message,
      code: 'PDF_GENERATION_ERROR'
    });
  } finally {
    // Ensure browser is closed even if errors occur
    if (browser) {
      try {
        await browser.close();
      } catch (closeError) {
        console.error('Error closing browser:', closeError);
      }
    }
  }
});

// Sentry error handler 
Sentry.setupExpressErrorHandler(app);

// global error handler
app.use(errorHandler);

// start server
const port =
  process.env.NODE_ENV === "production" ? process.env.PORT || 4000 : 4000;
app.listen(port, () => console.log("Server listening on port " + port));
