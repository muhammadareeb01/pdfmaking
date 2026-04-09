const fs = require('fs');
const path = require('path');
const { renderIEP } = require('./renderIEP');

async function main() {
  console.log('╔═══════════════════════════════════════╗');
  console.log('║   IEP PDF Renderer — Local Test       ║');
  console.log('╚═══════════════════════════════════════╝');
  console.log();

  const dataPath = path.join(__dirname, 'sampleData.json');
  console.log(`📄 Loading data from: ${dataPath}`);
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  console.log(`   ✅ Loaded ${Object.keys(data).length} fields`);
  console.log();

  console.log('🖨️  Rendering PDF...');
  const startTime = Date.now();

  try {
    const pdfBuffer = await renderIEP(data);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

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
    process.exit(1);
  }
}

main();
