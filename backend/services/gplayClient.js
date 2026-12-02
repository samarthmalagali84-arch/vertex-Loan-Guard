/**
 * Cross-runtime Google Play Scraper loader.
 * google-play-scraper v10+ ships as pure ESM ("type": "module"), which Node 20 serverless
 * runtimes cannot load via CommonJS require(). When running under Next.js /api/[...slug],
 * route.ts injects the ESM default export onto globalThis.__VERTEX_GOOGLE_PLAY_SCRAPER__.
 */
function resolveGplay() {
    if (globalThis.__VERTEX_GOOGLE_PLAY_SCRAPER__) {
        return globalThis.__VERTEX_GOOGLE_PLAY_SCRAPER__;
    }
    const mod = require('google-play-scraper');
    const resolved = mod && mod.default ? mod.default : mod;
    globalThis.__VERTEX_GOOGLE_PLAY_SCRAPER__ = resolved;
    return resolved;
}

module.exports = resolveGplay();
