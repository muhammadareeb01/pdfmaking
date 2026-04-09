/**
 * Next.js API Route — Pages Router
 * File: pages/api/render-iep.js
 *
 * POST /api/render-iep
 * Body: JSON with all IEP field values
 * Response: PDF file (application/pdf)
 *
 * Deploy setup:
 *   1. Place renderIEP.js and spanish_IEP_template_v4.html in project root
 *   2. npm install puppeteer-core @sparticuz/chromium
 *   3. Vercel config: increase function memory (1024 MB) and timeout (60s)
 */

// Increase body size limit for large JSON payloads
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '4mb',
    },
    // Increase timeout for PDF generation
    maxDuration: 60,
  },
};

import { renderIEP } from '../../renderIEP';

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const data = req.body;

    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Request body must be a JSON object.' });
    }

    // Generate PDF
    const pdfBuffer = await renderIEP(data);

    // Build filename from student info
    const lastName = data.studentLastName || 'Student';
    const firstName = data.studentFirstName || '';
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `IEP_${lastName}_${firstName}_${dateStr}.pdf`
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    // Send PDF response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('PDF generation failed:', error);
    res.status(500).json({
      error: 'Failed to generate PDF',
      message: error.message,
    });
  }
}
