// The favicon at 16 and 32 pixels (release 0.3.2, step 14; open decision #247, K3): the mark
// of `public/favicon.svg` drawn by a browser at each size on a clear ground, in its light
// colours, and written as `public/favicon-16.png` and `public/favicon-32.png`. The scalable
// picture is what a browser that takes one shows, with its dark colours where the browser
// asks; these two are for a browser that takes only a picture of fixed size.
//
// Usage: node tools/favicon.mjs        (writes the two files; they are kept in the repository)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mark = fs.readFileSync(path.join(root, "public", "favicon.svg"), "utf8");

const browser = await chromium.launch();
try {
  for (const size of [16, 32]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
      colorScheme: "light",
    });
    await page.setContent(
      `<body style="margin:0;background:transparent">${mark.replace("<svg ", `<svg width="${size}" height="${size}" style="display:block" `)}</body>`,
    );
    const file = path.join(root, "public", `favicon-${size}.png`);
    await page.screenshot({ path: file, omitBackground: true });
    console.log(`${path.relative(root, file)}: ${fs.statSync(file).size} bytes`);
    await page.close();
  }
} finally {
  await browser.close();
}
