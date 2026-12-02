const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '../third_party/anythingllm/server/storage/anythingllm.db');
const db = new Database(dbPath);

console.log("Inspecting workspaces in anythingllm.db...");
const workspaces = db.prepare("SELECT id, name, slug, openAiHistory, chatMode FROM workspaces").all();
console.log(workspaces);

console.log("\nUpdating openAiHistory to 1 so prompts stay fast, concise, and never hit token blowups...");
db.prepare("UPDATE workspaces SET openAiHistory = 1").run();

console.log("\nPurging stale test chat logs from workspace_chats...");
const deleted = db.prepare("DELETE FROM workspace_chats").run();
console.log(`Purged ${deleted.changes} old chat records.`);

const updated = db.prepare("SELECT id, name, slug, openAiHistory, chatMode FROM workspaces").all();
console.log("Updated workspaces:", updated);
