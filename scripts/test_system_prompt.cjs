const path = require('path');
const serverDir = path.join(__dirname, '../third_party/anythingllm/server');
process.chdir(serverDir);
require('dotenv').config({ path: path.join(serverDir, '.env') });

const { OpenAI } = require(path.join(serverDir, 'node_modules/openai'));

const openai = new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/"
});

async function testWithSystemVsUser() {
    const bigSystem = "You are VERTEX AI assistant.\n" + "Rules: ".repeat(300);

    console.log("1. Testing with role='system'...");
    try {
        const r1 = await openai.chat.completions.create({
            model: "gemini-3.5-flash-lite",
            messages: [
                { role: "system", content: bigSystem },
                { role: "user", content: "Is KreditBee safe?" }
            ]
        });
        console.log("System role success! Reply:", r1.choices[0]?.message?.content?.substring(0, 80));
    } catch (e) {
        console.error("System role failed:", e.status, e.message);
    }

    console.log("\n2. Testing with emulated role='user'...");
    try {
        const r2 = await openai.chat.completions.create({
            model: "gemini-3.5-flash-lite",
            messages: [
                { role: "user", content: bigSystem },
                { role: "assistant", content: "Understood." },
                { role: "user", content: "Is KreditBee safe?" }
            ]
        });
        console.log("Emulated user role success! Reply:", r2.choices[0]?.message?.content?.substring(0, 80));
    } catch (e) {
        console.error("Emulated user role failed:", e.status, e.message);
    }
}

testWithSystemVsUser();
