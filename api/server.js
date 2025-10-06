require("rootpath")();
const express = require("express");
const app = express();
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const errorHandler = require("../_middleware/error-handler");

app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(cookieParser());

// allow cors requests from any origin and with credentials
app.use(
  cors({
    origin: (origin, callback) => callback(null, true),
    credentials: true,
  })
);

// api routes
app.use("/team", require("../accounts/team.controller"));
app.use("/accounts", require("../accounts/accounts.controller"));
app.use("/operations", require("../operations/operations.controller"));
app.use("/orders", require("../orders/orders.controller"));
// swagger docs route
app.use("/api-docs", require("../_helpers/swagger"));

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

// global error handler
app.use(errorHandler);

// start server
const port =
  process.env.NODE_ENV === "production" ? process.env.PORT || 4000 : 4000;
app.listen(port, () => console.log("Server listening on port " + port));
