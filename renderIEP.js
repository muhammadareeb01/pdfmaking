/**
 * renderIEP.js
 * ─────────────────────────────────────────────────────────
 * Standalone drop-in function for a Next.js API route.
 * Takes a JSON object, injects values into the Spanish IEP
 * HTML template, and renders a PDF via Puppeteer.
 *
 * Works on:
 *   • Vercel Serverless  (uses @sparticuz/chromium)
 *   • Local development  (falls back to locally-installed Chrome)
 *
 * Usage in a Next.js API route (pages/api/renderIEP.js):
 *
 *   import { renderIEP } from '../../renderIEP';  // adjust path
 *   export default async function handler(req, res) {
 *     const pdfBuffer = await renderIEP(req.body);
 *     res.setHeader('Content-Type', 'application/pdf');
 *     res.setHeader('Content-Disposition',
 *       `attachment; filename="IEP_${req.body.studentLastName || 'document'}.pdf"`);
 *     res.send(pdfBuffer);
 *   }
 *
 * Usage in a Next.js App Router route (app/api/render-iep/route.js):
 *
 *   import { renderIEP } from '../../../renderIEP';
 *   export async function POST(request) {
 *     const data = await request.json();
 *     const pdfBuffer = await renderIEP(data);
 *     return new Response(pdfBuffer, {
 *       headers: {
 *         'Content-Type': 'application/pdf',
 *         'Content-Disposition': `attachment; filename="IEP_${data.studentLastName || 'document'}.pdf"`,
 *       },
 *     });
 *   }
 * ─────────────────────────────────────────────────────────
 */

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

// ─── Chromium resolution ─────────────────────────────────
// On Vercel, @sparticuz/chromium provides a headless binary.
// Locally, we look for common Chrome install paths.

let chromium;
try {
  chromium = require('@sparticuz/chromium');
} catch {
  chromium = null; // Running locally without @sparticuz/chromium
}

/**
 * Get the browser executable path depending on environment.
 */
async function getBrowser() {
  if (chromium) {
    // ── Vercel / AWS Lambda ──
    return puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });
  }

  // ── Local development ──
  // Try common Chrome paths
  const possiblePaths = [
    // Windows
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : null,
    // macOS
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    // Linux
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ].filter(Boolean);

  let executablePath = null;
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      executablePath = p;
      break;
    }
  }

  if (!executablePath) {
    throw new Error(
      'Chrome/Chromium not found. Install Chrome locally or set ' +
      'CHROME_EXECUTABLE_PATH env var. On Vercel, @sparticuz/chromium ' +
      'handles this automatically.'
    );
  }

  return puppeteer.launch({
    executablePath: process.env.CHROME_EXECUTABLE_PATH || executablePath,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  });
}

// ─── Template loading ────────────────────────────────────

/**
 * Load the HTML template from disk.
 * Looks for spanish_IEP_template_v4.html relative to this file,
 * or accepts an absolute path via the TEMPLATE_PATH env var.
 */
function loadTemplate() {
  const templatePath =
    process.env.IEP_TEMPLATE_PATH ||
    path.join(__dirname, 'spanish_IEP_template_v4.html');

  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found at: ${templatePath}`);
  }

  return fs.readFileSync(templatePath, 'utf-8');
}

// ─── Variable injection ──────────────────────────────────

/**
 * Inject JSON values into the HTML template.
 *
 * Two types of variables in the template:
 *
 * 1. TEXT FIELDS:  {{variableName}}
 *    → Replaced with the string value from JSON.
 *    → Missing keys become empty string.
 *
 * 2. CHECKBOX FIELDS: class="cb {{variableName}}"
 *    → If JSON value is "on" / true / "true" / "yes" / "checked"
 *      → class becomes "cb on" (shows checkmark)
 *    → Otherwise → class becomes "cb" (empty box)
 *
 * 3. HTML BLOCK FIELDS: {{accommodationsRows}}, {{otherSupportsRows}},
 *    {{servicesBlock}}, etc.
 *    → Replaced with raw HTML strings from JSON.
 *
 * @param {string} template  - Raw HTML template string
 * @param {object} data      - Key/value pairs to inject
 * @returns {string}         - Populated HTML
 */
function injectData(template, data) {
  if (!data || typeof data !== 'object') {
    return template;
  }

  // Replace all {{variableName}} patterns
  return template.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    const value = data[varName];

    // Variable not provided → empty string
    if (value === undefined || value === null) {
      return '';
    }

    // Checkbox context detection:
    // The template uses patterns like class="cb {{varName}}"
    // We need to determine if this is a checkbox context.
    // Since the regex processes each match independently, we detect
    // checkbox usage by checking if the variable is used in a class
    // attribute by looking at surrounding context in the original template.

    // For checkbox-type values: convert truthy → "on", falsy → ""
    if (isCheckboxValue(value)) {
      return isTruthy(value) ? 'on' : '';
    }

    // For text values, return as-is (HTML entities preserved from JSON)
    return String(value);
  });
}

/**
 * Determine if a value looks like a checkbox toggle.
 * Checkbox values in the JSON are expected to be:
 * - "on" / "" (string toggle)
 * - true / false (boolean)
 * - "true" / "false"
 * - "yes" / "no"
 * - "checked" / "unchecked"
 */
function isCheckboxValue(value) {
  if (typeof value === 'boolean') return true;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    return ['on', '', 'true', 'false', 'yes', 'no', 'checked', 'unchecked'].includes(lower);
  }
  return false;
}

/**
 * Convert various truthy representations to boolean.
 */
function isTruthy(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    return ['on', 'true', 'yes', 'checked'].includes(lower);
  }
  return Boolean(value);
}

// ─── Page numbering ──────────────────────────────────────

/**
 * Inject page numbers into the rendered HTML.
 * Replaces "Página _____ de _____" with actual numbers.
 *
 * @param {string} html - Populated HTML
 * @returns {string}    - HTML with page numbers
 */
function injectPageNumbers(html) {
  // Count total pages (each <div class="page"> is one page)
  const pageCount = (html.match(/<div\s+class="page"/g) || []).length;

  let currentPage = 0;
  return html.replace(
    /Página\s*_____\s*de\s*_____/g,
    () => {
      currentPage++;
      return `Página ${currentPage} de ${pageCount}`;
    }
  );
}

// ─── PDF rendering ───────────────────────────────────────

/**
 * Render the IEP document as a PDF.
 *
 * @param {object}  data    - JSON object with all IEP field values
 * @param {object}  [options] - Optional overrides
 * @param {string}  [options.templatePath] - Custom template path
 * @param {boolean} [options.includePageNumbers] - Auto-number pages (default: true)
 * @param {string}  [options.format] - Paper format (default: 'Letter')
 * @param {boolean} [options.landscape] - Landscape mode (default: false)
 * @param {object}  [options.margin] - Page margins
 * @returns {Promise<Buffer>} - PDF file buffer
 */
async function renderIEP(data, options = {}) {
  const {
    includePageNumbers = true,
    format = 'Letter',
    landscape = false,
    margin = { top: '0in', right: '0in', bottom: '0in', left: '0in' },
  } = options;

  // 1. Load and populate template
  let html = loadTemplate();
  html = injectData(html, data);

  if (includePageNumbers) {
    html = injectPageNumbers(html);
  }

  // 2. Launch browser
  let browser = null;
  try {
    browser = await getBrowser();
    const page = await browser.newPage();

    // 3. Set content and wait for full render
    await page.setContent(html, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });

    // 4. Generate PDF
    const pdfBuffer = await page.pdf({
      format,
      landscape,
      margin,
      printBackground: true,
      preferCSSPageSize: true,
    });

    return Buffer.from(pdfBuffer);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// ─── Exports ─────────────────────────────────────────────

module.exports = {
  renderIEP,
  injectData,
  injectPageNumbers,
  loadTemplate,
};
