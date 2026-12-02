require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function testGemini() {
    console.log('Testing Gemini API with key:', process.env.GEMINI_API_KEY ? 'Present' : 'MISSING');
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    try {
        const start = Date.now();
        const res = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: 'Hello, reply with "OK"',
        });
        console.log('Gemini Success in', Date.now() - start, 'ms');
        console.log('Response text:', res.text);
    } catch (err) {
        console.error('Gemini Error:', err.message);
        console.error('Status:', err.status);
    }
}

testGemini();
