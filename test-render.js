/**
 * test-render.js
 * ─────────────────────────────────────────────────────────
 * Local test script to verify renderIEP works.
 * Generates a PDF from sampleData.json and saves it to disk.
 *
 * Run:   node test-render.js
 * ─────────────────────────────────────────────────────────
 */

const fs = require('fs');
const path = require('path');
const { renderIEP } = require('./renderIEP');

async function main() {
  console.log('╔═══════════════════════════════════════╗');
  console.log('║   IEP PDF Renderer — Local Test       ║');
  console.log('╚═══════════════════════════════════════╝');
  console.log();

  // Load sample data
  const dataPath = path.join(__dirname, 'sampleData.json');
  console.log(`📄 Loading data from: ${dataPath}`);
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  console.log(`   ✅ Loaded ${Object.keys(data).length} fields`);
  console.log();

  // Render PDF
  console.log('🖨️  Rendering PDF...');
  const startTime = Date.now();

  try {
    const pdfBuffer = await renderIEP(data);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    // Save output
    const outputPath = path.join(__dirname, 'output_IEP.pdf');
    fs.writeFileSync(outputPath, pdfBuffer);

    console.log(`   ✅ PDF generated in ${elapsed}s`);
    console.log(`   📁 Saved to: ${outputPath}`);
    console.log(`   📏 File size: ${(pdfBuffer.length / 1024).toFixed(1)} KB`);
    console.log();
    console.log('🎉 Done! Open the PDF to verify formatting.');
  } catch (err) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.error(`   ❌ Failed after ${elapsed}s`);
    console.error(`   Error: ${err.message}`);
    console.error();
    console.error('Troubleshooting:');
    console.error('  1. Make sure Chrome is installed locally');
    console.error('  2. Or set CHROME_EXECUTABLE_PATH env variable');
    console.error('  3. Check that spanish_IEP_template_v4.html exists');
    process.exit(1);
  }
}

main();
