/**
 * VERTEX PHASE 9.2 — AUDIO & MULTILINGUAL SPEECH ROUTES
 * 
 * Routes:
 * - GET  /api/audio/languages   -> List supported Indic & English languages
 * - POST /api/audio/transcribe  -> Multilingual STT via Groq Whisper (raw audio or base64 JSON)
 * - GET  /api/audio/speak       -> Neural TTS audio streaming (GET)
 * - POST /api/audio/speak       -> Neural TTS audio streaming (POST)
 * - GET  /api/audio/diagnostics -> STT & TTS system health & provider info
 */

'use strict';

const express = require('express');
const router = express.Router();
const speechService = require('../services/speechService');

// Parse raw binary audio up to 25MB for transcribe endpoint
const rawAudioParser = express.raw({
    type: ['audio/*', 'application/octet-stream', 'multipart/form-data'],
    limit: '25mb'
});

/**
 * Diagnostic & configuration endpoint
 */
router.get('/diagnostics', (req, res) => {
    res.json({
        success: true,
        sttProvider: 'Groq Whisper',
        sttModel: 'whisper-large-v3',
        groqConfigured: !!process.env.GROQ_API_KEY,
        ttsProvider: 'GoogleTranslateTtsProvider (Community Proxy)',
        ttsFallback: 'BrowserSpeechSynthesis',
        supportedLanguages: speechService.SUPPORTED_LANGUAGES,
        maxAudioSizeBytes: 25 * 1024 * 1024
    });
});

/**
 * List supported languages
 */
router.get('/languages', (req, res) => {
    res.json({
        success: true,
        languages: Object.values(speechService.SUPPORTED_LANGUAGES)
    });
});

/**
 * Multilingual Speech-to-Text (STT)
 * Accepts either:
 * 1. Raw binary audio stream with Content-Type: audio/*
 * 2. JSON payload: { audioBase64: '...', mimeType: 'audio/webm', language: 'kn' }
 */
router.post('/transcribe', rawAudioParser, async (req, res) => {
    try {
        let buffer = null;
        let mimeType = 'audio/webm';
        let language = req.query.language || req.headers['x-audio-language'] || null;
        let prompt = req.query.prompt || null;

        if (Buffer.isBuffer(req.body) && req.body.length > 0) {
            buffer = req.body;
            if (req.headers['content-type'] && req.headers['content-type'].startsWith('audio/')) {
                mimeType = req.headers['content-type'];
            }
        } else if (req.body && req.body.audioBase64) {
            buffer = Buffer.from(req.body.audioBase64, 'base64');
            if (req.body.mimeType) mimeType = req.body.mimeType;
            if (req.body.language) language = req.body.language;
            if (req.body.prompt) prompt = req.body.prompt;
        } else {
            return res.status(400).json({
                success: false,
                error: 'MISSING_AUDIO',
                message: 'No audio data received. Provide raw audio binary or JSON { audioBase64, mimeType }.'
            });
        }

        const result = await speechService.transcribeAudio({
            buffer,
            mimeType,
            language,
            prompt
        });

        res.json(result);
    } catch (err) {
        console.error('Audio transcribe error:', err.message);
        res.status(500).json({
            success: false,
            error: 'TRANSCRIPTION_FAILED',
            message: err.message
        });
    }
});

/**
 * Text-to-Speech (TTS) stream - GET
 * Example: /api/audio/speak?text=Hello&language=en
 */
router.get('/speak', async (req, res) => {
    try {
        const text = req.query.text;
        const language = req.query.lang || req.query.language || 'en';

        if (!text || typeof text !== 'string' || !text.trim()) {
            return res.status(400).json({
                success: false,
                error: 'MISSING_TEXT',
                message: 'Query parameter "text" is required.'
            });
        }

        const { audioBuffer, contentType, provider, cached } = await speechService.synthesizeSpeech(text, language);

        res.set({
            'Content-Type': contentType || 'audio/mpeg',
            'Content-Length': audioBuffer.length,
            'Cache-Control': 'public, max-age=3600',
            'X-TTS-Provider': provider,
            'X-TTS-Cached': cached ? 'true' : 'false'
        });

        res.end(audioBuffer);
    } catch (err) {
        console.error('Audio speak error:', err.message);
        res.status(500).json({
            success: false,
            error: 'SYNTHESIS_FAILED',
            message: err.message
        });
    }
});

/**
 * Text-to-Speech (TTS) stream - POST
 * Example: POST /api/audio/speak { text: "...", language: "kn" }
 */
router.post('/speak', async (req, res) => {
    try {
        const { text, language = 'en' } = req.body || {};

        if (!text || typeof text !== 'string' || !text.trim()) {
            return res.status(400).json({
                success: false,
                error: 'MISSING_TEXT',
                message: 'Field "text" is required in request body.'
            });
        }

        const { audioBuffer, contentType, provider, cached } = await speechService.synthesizeSpeech(text, language);

        res.set({
            'Content-Type': contentType || 'audio/mpeg',
            'Content-Length': audioBuffer.length,
            'Cache-Control': 'public, max-age=3600',
            'X-TTS-Provider': provider,
            'X-TTS-Cached': cached ? 'true' : 'false'
        });

        res.end(audioBuffer);
    } catch (err) {
        console.error('Audio speak error:', err.message);
        res.status(500).json({
            success: false,
            error: 'SYNTHESIS_FAILED',
            message: err.message
        });
    }
});

module.exports = router;
