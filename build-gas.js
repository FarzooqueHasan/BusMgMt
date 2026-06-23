import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');

function compileGasBundle() {
  console.log('Compiling single-file bundle for Google Apps Script...');
  
  const htmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    console.error('Error: dist/index.html not found. Run "npm run build" first.');
    process.exit(1);
  }
  
  let html = fs.readFileSync(htmlPath, 'utf8');
  const assetsDir = path.join(DIST_DIR, 'assets');
  
  if (!fs.existsSync(assetsDir)) {
    console.error('Error: dist/assets directory not found.');
    process.exit(1);
  }
  
  const files = fs.readdirSync(assetsDir);
  
  const cssFile = files.find(f => f.endsWith('.css'));
  const jsFile = files.find(f => f.endsWith('.js'));
  
  if (!cssFile || !jsFile) {
    console.error('Error: Could not find compiled CSS or JS assets in dist/assets.');
    process.exit(1);
  }
  
  const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
  const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
  
  // 1. Replace the stylesheet link with inline style tag
  // Pattern matches typical: <link rel="stylesheet" crossorigin href="/assets/index-*.css">
  const cssRegex = /<link\s+rel="stylesheet"[^>]*href="[^"]*assets\/[^"]*css"[^>]*>/i;
  html = html.replace(cssRegex, `<style>\n${cssContent}\n</style>`);
  
  // 2. Replace the module script tag with inline script tag
  // Pattern matches typical: <script type="module" crossorigin src="/assets/index-*.js"></script>
  const jsRegex = /<script\s+type="module"[^>]*src="[^"]*assets\/[^"]*js"[^>]*>\s*<\/script>/i;
  html = html.replace(jsRegex, `<script>\n${jsContent}\n</script>`);
  
  // 3. Clean up PWA service worker references inside Apps Script bundle
  // (In Apps Script mode, service worker won't work and causes console errors because it's served over sandbox)
  // Let's strip the service worker registration code from our JS bundle in the Apps Script HTML output
  html = html.replace(/navigator\.serviceWorker\.register\([^)]*\)/g, '/* disabled in GAS */');
  
  const outPath = path.join(DIST_DIR, 'gas-index.html');
  fs.writeFileSync(outPath, html, 'utf8');
  
  console.log(`\nSuccess! Compiled single-file Apps Script bundle saved to:`);
  console.log(`-> ${outPath}`);
  console.log(`Copy the contents of this file and paste it into "index.html" in Google Apps Script.\n`);
}

compileGasBundle();
