const puppeteer = require('puppeteer');
const GIFEncoder = require('gif-encoder-2');
const { PNG } = require('pngjs');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const url = 'https://qkralswl717.github.io/date-banner/index-1.html';
const output = path.join(__dirname, 'index-1.gif');
const width = 860;
const frameDelay = 200;
const duration = 6000;

async function generateGif() {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.emulateTimezone('Asia/Seoul');
    await page.setViewport({ width, height: 400, deviceScaleFactor: 1 });
    const localHtml = path.join(__dirname, 'index-1.html');
    const navigation = { waitUntil: 'networkidle0', timeout: 60000 };
    const published = await page.goto(url, navigation).catch(() => null);
    // A self-contained local copy lets the same run publish design changes.
    if (!published?.ok() || (await published.text()) !== fs.readFileSync(localHtml, 'utf8')) {
      await page.goto(pathToFileURL(localHtml).href, navigation);
    }
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const banner = await page.waitForSelector('.banner');
    const bounds = await banner.boundingBox();
    const date = await page.waitForSelector('#eventDate.blink');
    await date.evaluate(element => {
      if (!element.textContent.trim()) throw new Error('Banner date is missing');
      const animation = element.getAnimations()[0];
      if (!animation) throw new Error('Banner animation is missing');
      animation.pause();
      animation.currentTime = 0;
    });

    const encoder = new GIFEncoder(width, bounds.height);
    encoder.setRepeat(0);
    encoder.setDelay(frameDelay);
    encoder.setQuality(10);
    encoder.start();
    for (let time = 0; time < duration; time += frameDelay) {
      await date.evaluate((element, frameTime) => {
        element.getAnimations()[0].currentTime = frameTime;
      }, time);
      const screenshot = await page.screenshot({ clip: bounds });
      encoder.addFrame(PNG.sync.read(Buffer.from(screenshot)).data);
    }
    encoder.finish();
    fs.writeFileSync(output, encoder.out.getData());
  } finally {
    await browser.close();
  }
}

generateGif().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
