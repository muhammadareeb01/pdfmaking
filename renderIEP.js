const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

let chromium;
try {
  chromium = require('@sparticuz/chromium');
} catch {
  chromium = null;
}

async function getBrowser() {
  const isVercel = !!process.env.VERCEL || !!process.env.AWS_REGION;

  if (chromium && isVercel) {
    return puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });
  }

  const possiblePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : null,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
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
    throw new Error('Chrome/Chromium not found. Install Chrome locally or set CHROME_EXECUTABLE_PATH env var.');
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

function loadTemplate() {
  const templatePath =
    process.env.IEP_TEMPLATE_PATH ||
    path.join(__dirname, 'spanish_IEP_template_v4.html');

  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found at: ${templatePath}`);
  }

  return fs.readFileSync(templatePath, 'utf-8');
}

function injectData(template, data) {
  if (!data || typeof data !== 'object') {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    const value = data[varName];

    if (value === undefined || value === null) {
      return '';
    }

    if (isCheckboxValue(value)) {
      return isTruthy(value) ? 'on' : '';
    }

    return String(value);
  });
}

function isCheckboxValue(value) {
  if (typeof value === 'boolean') return true;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    return ['on', '', 'true', 'false', 'yes', 'no', 'checked', 'unchecked'].includes(lower);
  }
  return false;
}

function isTruthy(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    return ['on', 'true', 'yes', 'checked'].includes(lower);
  }
  return Boolean(value);
}

function injectPageNumbers(html) {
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

async function renderIEP(data, options = {}) {
  const {
    includePageNumbers = true,
    format = 'Letter',
    landscape = false,
    margin = { top: '0in', right: '0in', bottom: '0in', left: '0in' },
  } = options;

  let html = loadTemplate();
  html = injectData(html, data);

  if (includePageNumbers) {
    html = injectPageNumbers(html);
  }

  let browser = null;
  try {
    browser = await getBrowser();
    const page = await browser.newPage();

    await page.setContent(html, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });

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

module.exports = {
  renderIEP,
  injectData,
  injectPageNumbers,
  loadTemplate,
};
