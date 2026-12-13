/**
 * BorrowBeacon — Feature 5: Scam Watch API Routes (`/api/scam-watch`)
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const scamWatchService = require('../services/scamWatchService');

router.get('/feed', async (req, res) => {
    try {
        const data = await scamWatchService.getScamWatchFeed(req.query || {});
        return res.json(data);
    } catch (err) {
        console.error('[SCAM_WATCH_FEED_ERR]', err.message);
        return res.status(500).json({ error: 'Unable to load scam intelligence feed.' });
    }
});

router.get('/lookup', async (req, res) => {
    try {
        const result = await scamWatchService.lookupScamEntity(req.query.q || '');
        return res.json(result);
    } catch (err) {
        return res.status(500).json({ error: 'Lookup failed cleanly.' });
    }
});

router.post('/refresh', requireAuth, async (req, res) => {
    try {
        const sync = await scamWatchService.syncScamWatchFeed({ force: true });
        return res.json(sync);
    } catch (err) {
        return res.status(500).json({ error: 'Sync refresh failed cleanly.' });
    }
});

router.get('/subscriptions', requireAuth, async (req, res) => {
    try {
        const subscriptions = await scamWatchService.listSubscriptions(req.user.id);
        return res.json({ subscriptions });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to load alert subscriptions.' });
    }
});

router.post('/subscriptions', requireAuth, async (req, res) => {
    try {
        const subscriptions = await scamWatchService.upsertSubscription(req.user.id, req.body || {}, req.ip);
        return res.json({ subscriptions });
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
});

router.get('/watchlist', requireAuth, async (req, res) => {
    try {
        const items = await scamWatchService.listWatchlist(req.user.id);
        return res.json({ items });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to load watchlist.' });
    }
});

router.post('/watchlist', requireAuth, async (req, res) => {
    try {
        const item = await scamWatchService.addWatchlistEntry(req.user.id, req.body || {}, req.ip);
        return res.status(201).json({ item });
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
});

router.delete('/watchlist/:id', requireAuth, async (req, res) => {
    try {
        const resDel = await scamWatchService.deleteWatchlistEntry(req.user.id, req.params.id, req.ip);
        if (resDel.status !== 200) return res.status(resDel.status).json({ error: resDel.error });
        return res.json({ deleted: true });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to remove watchlist item.' });
    }
});

module.exports = router;
