const express = require('express');
const router = express.Router();
const mlClient = require('../services/mlInferenceClient');

router.get('/models/status', async (req, res) => {
    try {
        const status = await mlClient.getModelsStatus();
        res.json(status);
    } catch (err) {
        res.status(500).json({ error: 'FAILED_TO_FETCH_MODEL_STATUS', message: err.message });
    }
});

router.get('/datasets/status', async (req, res) => {
    try {
        const status = await mlClient.getDatasetsStatus();
        res.json(status);
    } catch (err) {
        res.status(500).json({ error: 'FAILED_TO_FETCH_DATASET_STATUS', message: err.message });
    }
});

router.get('/datasets', async (req, res) => {
    try {
        const data = await mlClient.getDatasets();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: 'FAILED_TO_FETCH_DATASETS', message: err.message });
    }
});

router.get('/datasets/:id', async (req, res) => {
    try {
        const dataset = await mlClient.getDataset(req.params.id);
        if (!dataset) {
            return res.status(404).json({
                error: 'DATASET_NOT_FOUND',
                message: `Dataset '${req.params.id}' was not found in ScamScope dataset manifest.`
            });
        }
        res.json(dataset);
    } catch (err) {
        res.status(500).json({ error: 'FAILED_TO_FETCH_DATASET', message: err.message });
    }
});

module.exports = router;
