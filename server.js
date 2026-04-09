/**
 * server.js — Development Server
 * ─────────────────────────────────────────────────────────
 * Serves the HTML template for preview and provides
 * an API endpoint to test PDF generation.
 *
 * Endpoints:
 *   GET  /              → HTML preview with sample data injected
 *   GET  /raw           → Raw HTML template (no data injected)
 *   POST /api/render    → Generate PDF from JSON body
 *   GET  /api/test-pdf  → Generate PDF with sample data
 * ─────────────────────────────────────────────────────────
 */

const express = require('express');
const fs = require('fs');
const path = require('path');
const { renderIEP, loadTemplate, injectData, injectPageNumbers } = require('./renderIEP');

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON bodies up to 4MB
app.use(express.json({ limit: '4mb' }));

// ─── Load sample data ────────────────────────────────────
function getSampleData() {
  const dataPath = path.join(__dirname, 'sampleData.json');
  return JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
}

// ─── GET / — Preview HTML with sample data ───────────────
app.get('/', (req, res) => {
  try {
    let html = loadTemplate();
    const data = getSampleData();
    html = injectData(html, data);
    html = injectPageNumbers(html);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    res.status(500).send(`<h1>Error</h1><pre>${err.message}</pre>`);
  }
});

// ─── GET /raw — Raw template without injection ───────────
app.get('/raw', (req, res) => {
  try {
    const html = loadTemplate();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    res.status(500).send(`<h1>Error</h1><pre>${err.message}</pre>`);
  }
});

// ─── POST /api/render — Generate PDF from JSON ──────────
app.post('/api/render', async (req, res) => {
  try {
    const data = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Body must be JSON object' });
    }

    console.log('🖨️  Generating PDF...');
    const startTime = Date.now();
    const pdfBuffer = await renderIEP(data);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`   ✅ PDF generated in ${elapsed}s (${(pdfBuffer.length / 1024).toFixed(0)} KB)`);

    const lastName = data.studentLastName || 'Student';
    const filename = `IEP_${lastName}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('❌ PDF generation failed:', err.message);
    res.status(500).json({ error: 'PDF generation failed', message: err.message });
  }
});

// ─── GET /api/test-pdf — Generate test PDF with sample data ─
app.get('/api/test-pdf', async (req, res) => {
  try {
    const data = getSampleData();
    console.log('🖨️  Generating test PDF with sample data...');
    const startTime = Date.now();
    const pdfBuffer = await renderIEP(data);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`   ✅ Test PDF generated in ${elapsed}s (${(pdfBuffer.length / 1024).toFixed(0)} KB)`);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="IEP_Test.pdf"');
    res.send(pdfBuffer);
  } catch (err) {
    console.error('❌ PDF generation failed:', err.message);
    res.status(500).json({ error: 'PDF generation failed', message: err.message });
  }
});

// ─── Serve static files (for any assets) ─────────────────
app.use(express.static(__dirname));

// ─── Start server ────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('╔═══════════════════════════════════════════════════╗');
  console.log('║       IEP PDF Renderer — Dev Server               ║');
  console.log('╠═══════════════════════════════════════════════════╣');
  console.log(`║  🌐 Preview:    http://localhost:${PORT}/              ║`);
  console.log(`║  📄 Raw HTML:   http://localhost:${PORT}/raw            ║`);
  console.log(`║  🖨️  Test PDF:   http://localhost:${PORT}/api/test-pdf  ║`);
  console.log(`║  📮 API (POST): http://localhost:${PORT}/api/render    ║`);
  console.log('╚═══════════════════════════════════════════════════╝');
  console.log('');
});
