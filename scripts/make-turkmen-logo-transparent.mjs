/**
 * Remove white/black canvas from Turkmen Petroleum logo (transparent PNG).
 * Source: logo-turkmen-emblem.png (or logo-turkmen.png)
 * Run: npm run logo:turkmen-transparent
 */
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const publicDir = path.join(process.cwd(), 'public');

function isBg(r, g, b) {
  return (r >= 238 && g >= 238 && b >= 238) || (r <= 28 && g <= 28 && b <= 28);
}

async function makeTransparent(inputPath, outputPath) {
  const input = path.join(publicDir, inputPath);
  if (!fs.existsSync(input)) throw new Error(`Missing ${inputPath}`);
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (isBg(r, g, b)) data[i + 3] = 0;
  }

  await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png({ compressionLevel: 9 })
    .toFile(path.join(publicDir, outputPath));

  console.log(`✓ ${outputPath}`);
}

async function main() {
  const candidates = ['logo-turkmen-emblem.png', 'logo-turkmen.png'];
  const src = candidates.find((f) => fs.existsSync(path.join(publicDir, f)));
  if (!src) throw new Error('No Turkmen logo source found in public/');

  await makeTransparent(src, 'logo-turkmen.png');
  await makeTransparent(src, 'logo-turkmen-emblem.png');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
