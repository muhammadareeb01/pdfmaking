/**
 * Next.js API Route — App Router
 * File: app/api/render-iep/route.js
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

import { renderIEP } from '../../../renderIEP';

// Increase timeout for Vercel serverless
export const maxDuration = 60;

export async function POST(request) {
  try {
    const data = await request.json();

    if (!data || typeof data !== 'object') {
      return Response.json(
        { error: 'Request body must be a JSON object.' },
        { status: 400 }
      );
    }

    // Generate PDF
    const pdfBuffer = await renderIEP(data);

    // Build filename from student info
    const lastName = data.studentLastName || 'Student';
    const firstName = data.studentFirstName || '';
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `IEP_${lastName}_${firstName}_${dateStr}.pdf`
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    // Return PDF response
    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(pdfBuffer.length),
      },
    });
  } catch (error) {
    console.error('PDF generation failed:', error);
    return Response.json(
      { error: 'Failed to generate PDF', message: error.message },
      { status: 500 }
    );
  }
}
