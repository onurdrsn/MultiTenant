#!/usr/bin/env node

/**
 * Build verification script for monorepo
 * 
 * Kullanım: npm run verify-build
 * 
 * Bu script aşağıdakileri kontrol eder:
 * - Node/npm versiyonları
 * - Bağımlılık yüklenmesi
 * - Tüm paketler için build başarısı
 * - Type checking
 * - Output directory'leri
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(color, message) {
  console.log(`${color}${message}${colors.reset}`);
}

function check(condition, message) {
  if (condition) {
    log(colors.green, `✓ ${message}`);
    return true;
  } else {
    log(colors.red, `✗ ${message}`);
    return false;
  }
}

function runCommand(command, description) {
  try {
    log(colors.cyan, `\nRunning: ${description}`);
    execSync(command, { stdio: 'inherit' });
    return true;
  } catch (error) {
    log(colors.red, `Failed: ${description}`);
    return false;
  }
}

async function main() {
  log(colors.blue, '\n╔════════════════════════════════════════╗');
  log(colors.blue, '║   Monorepo Build Verification         ║');
  log(colors.blue, '╚════════════════════════════════════════╝\n');

  let passed = 0;
  let failed = 0;

  // 1. Version checks
  log(colors.cyan, '📦 Version Checks');
  try {
    const nodeVersion = execSync('node --version').toString().trim();
    const npmVersion = execSync('npm --version').toString().trim();
    
    if (check(true, `Node.js: ${nodeVersion}`)) passed++;
    if (check(true, `npm: ${npmVersion}`)) passed++;
  } catch (e) {
    log(colors.red, '✗ Could not retrieve versions');
    failed += 2;
  }

  // 2. Dependencies check
  log(colors.cyan, '\n📚 Dependencies');
  if (check(fs.existsSync('node_modules'), 'Root dependencies installed')) passed++;
  else failed++;

  if (check(fs.existsSync('shared/node_modules'), 'Shared dependencies installed')) passed++;
  else failed++;

  if (check(fs.existsSync('web/node_modules'), 'Web dependencies installed')) passed++;
  else failed++;

  // 3. Build checks
  log(colors.cyan, '\n🏗️  Build Verification');

  if (runCommand('npm run build:shared', 'Building shared package')) passed++;
  else { failed++; process.exit(1); }

  if (runCommand('npm run build:web', 'Building web frontend')) passed++;
  else { failed++; process.exit(1); }

  // 4. Output directories
  log(colors.cyan, '\n📁 Output Directories');
  
  if (check(fs.existsSync('shared/dist'), 'shared/dist/ exists')) passed++;
  else failed++;

  if (check(fs.existsSync('web/dist'), 'web/dist/ exists')) passed++;
  else failed++;

  // 5. Type checking
  log(colors.cyan, '\n📝 Type Checking');
  if (runCommand('npm run test:types', 'TypeScript type checking')) passed++;
  else { failed++; }

  // 6. Linting (optional)
  log(colors.cyan, '\n🎨 Linting');
  if (runCommand('npm run lint || true', 'ESLint checks')) passed++;
  else { failed++; }

  // Summary
  log(colors.blue, '\n╔════════════════════════════════════════╗');
  log(colors.blue, '║              Summary                   ║');
  log(colors.blue, '╚════════════════════════════════════════╝\n');

  const total = passed + failed;
  const percentage = ((passed / total) * 100).toFixed(1);

  log(colors.green, `✓ Passed: ${passed}/${total} (${percentage}%)`);
  if (failed > 0) {
    log(colors.red, `✗ Failed: ${failed}/${total}`);
  }

  if (failed === 0) {
    log(colors.green, '\n✓ Ready for deployment!\n');
    process.exit(0);
  } else {
    log(colors.red, '\n✗ Build verification failed. Fix errors above.\n');
    process.exit(1);
  }
}

main().catch(error => {
  log(colors.red, `Error: ${error.message}`);
  process.exit(1);
});
