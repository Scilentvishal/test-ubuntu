// generateBuildInfo.js
const fs = require('fs');
const path = require('path');

const buildInfoPath = path.join(__dirname, 'build', 'build-info.txt');


// Ensure the build directory exists
if (!fs.existsSync(path.join(__dirname, 'build'))) {
    fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
    }

    const buildInfo = `Build Timestamp: ${new Date().toISOString()}\n`;

fs.writeFileSync(buildInfoPath, buildInfo);

console.log(`Build info generated at ${buildInfoPath}`);