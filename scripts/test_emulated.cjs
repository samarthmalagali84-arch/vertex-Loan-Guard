const path = require('path');
const serverDir = path.join(__dirname, '../third_party/anythingllm/server');
process.chdir(serverDir);
require('dotenv').config({ path: path.join(serverDir, '.env') });

const { OpenAI } = require(path.join(serverDir, 'node_modules/openai'));

const openai = new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/"
});

async function testEmulated() {
    const context = `You are VERTEX AI assistant.\nContext: [CONTEXT 0]:\nRBI Digital Lending Directions 2022: Lenders and DLAs cannot access mobile contacts, SMS, call logs, media files under any circumstances.\n[END CONTEXT 0]`;

    console.log("Testing emulated prompt on gemini-3.5-flash-lite...");
    try {
        const res = await openai.chat.completions.create({
            model: "gemini-3.5-flash-lite",
            messages: [
                { role: "user", content: context },
                { role: "assistant", content: "Understood. I will act as VERTEX AI assistant and follow all RBI directions strictly." },
                { role: "user", content: "Can digital lending apps access my contacts?" }
            ]
        });
        console.log("SUCCESS! Status: 200");
        console.log("Tokens:", res.usage);
        console.log("Reply:\n", res.choices[0]?.message?.content);
    } catch (e) {
        console.error("FAILED:", e.status, e.message);
    }
}

testEmulated();
