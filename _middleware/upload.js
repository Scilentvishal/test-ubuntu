const util = require("util");
const multer = require("multer");
const path = require("path");
const maxSize = 2 * 1024 * 1024;
const rootDir = path.resolve(__dirname, "..");

let storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "/tmp/");
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now(); // Get current timestamp
    const fileExtension = path.extname(file.originalname); // Get file extension
    const fileName = `${timestamp}${fileExtension}`; // Concatenate timestamp and file extension
    cb(null, fileName); // Call the callback function with the generated filename
  },
});

// Function to validate file types
const fileFilter = (req, file, cb) => {
  // Allowed file types: CSV and Excel (XLS, XLSX)
  const allowedFileTypes =
    /csv|xlsx|vnd.openxmlformats-officedocument.spreadsheetml.sheet?/i;
  const extname = allowedFileTypes.test(path.extname(file.originalname));
  const mimetype = allowedFileTypes.test(file.mimetype);

  if (extname && mimetype) {
    cb(null, true); // File type is allowed
  } else {
    cb(new Error("Only CSV and Excel files (XLS, XLSX) are allowed."));
  }
};

let uploadFile = multer({
  storage: storage,
  limits: { fileSize: maxSize },
  fileFilter: fileFilter, // Apply file type validation
}).single("file");

let uploadFileMiddleware = util.promisify(uploadFile);
module.exports = uploadFileMiddleware;
