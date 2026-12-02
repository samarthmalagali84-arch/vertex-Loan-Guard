const path = require('path');
const serverDir = path.join(__dirname, '../third_party/anythingllm/server');
process.chdir(serverDir);
require('dotenv').config({ path: path.join(serverDir, '.env') });

const { GeminiLLM } = require('../third_party/anythingllm/server/utils/AiProviders/gemini');

async function testGemini() {
    console.log("Testing GeminiLLM with model:", process.env.GEMINI_LLM_MODEL_PREF);
    const gemini = new GeminiLLM(null, process.env.GEMINI_LLM_MODEL_PREF);
    
    try {
        const reply = await gemini.getChatCompletion([
            { role: 'user', content: 'Reply in one short sentence: What is VERTEX?' }
        ], { temperature: 0.2 });
        console.log("Gemini response success! Text:", reply);
    } catch (err) {
        console.error("Gemini failed:", err.message);
    }
}

testGemini();
