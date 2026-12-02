const fs = require('fs');

async function testRoundtrip() {
    console.log('1. Fetching TTS audio for "Hello LoanGuard"...');
    const ttsRes = await fetch('http://127.0.0.1:3050/api/audio/speak?text=Hello+LoanGuard&language=en');
    const audioBuf = Buffer.from(await ttsRes.arrayBuffer());
    console.log('Got audio buffer bytes:', audioBuf.length);

    console.log('2. Sending audio to /api/audio/transcribe...');
    const transRes = await fetch('http://127.0.0.1:3050/api/audio/transcribe?language=en', {
        method: 'POST',
        headers: { 'Content-Type': 'audio/mpeg' },
        body: audioBuf
    });
    const data = await transRes.json();
    console.log('Transcription result:', data);
}

testRoundtrip().catch(e => console.error(e));
