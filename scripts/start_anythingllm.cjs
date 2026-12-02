const path = require('path');
const serverDir = path.resolve(__dirname, '../third_party/anythingllm/server');
process.chdir(serverDir);

// Ensure storage dir is explicitly set
process.env.STORAGE_DIR = path.resolve(serverDir, 'storage');
process.env.SERVER_PORT = process.env.SERVER_PORT || "3001";
process.env.DATABASE_URL = `file:${path.resolve(serverDir, 'storage/anythingllm.db')}`;

console.log(`[VERTEX-AnythingLLM Launcher] Starting AnythingLLM server in ${serverDir}...`);
console.log(`[VERTEX-AnythingLLM Launcher] Storage dir: ${process.env.STORAGE_DIR}`);
console.log(`[VERTEX-AnythingLLM Launcher] Database: ${process.env.DATABASE_URL}`);
console.log(`[VERTEX-AnythingLLM Launcher] Target Port: ${process.env.SERVER_PORT}`);

// Require server entry point
require(path.join(serverDir, 'index.js'));
