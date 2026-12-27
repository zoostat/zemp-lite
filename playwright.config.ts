import { defineConfig, devices } from "@playwright/test";

// The browser tests run against the built interface, in the two engines the editions meet:
// Chromium (the browsers, and WebView2 on Windows) and WebKit (Safari, and the web views of
// macOS and Linux; Zemp Specification, section 3).
// The tests serve the build on a port of their own, so that a preview the owner keeps open on
// Vite's usual port (4173, `npm run preview`) never stops the routine.
const port = 4174;
// Here, and wherever the routine is run whole, the tests build the app and then serve it.
// On GitHub the app is built once and that build is handed to the four machines that each
// run a part of these tests (release 0.5, step 13a): there `ZEMP_BUILT=1` says that `dist`
// is already the build under test, and it is served as it is, not built again.
const built = process.env["ZEMP_BUILT"] === "1";
const serve = `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`;

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  forbidOnly: true,
  reporter: "list",
  // A kept text is the same in every browser and on every machine.
  snapshotPathTemplate: "{testDir}/snapshots/{arg}{ext}",
  // A test that fails leaves a picture of the page, which GitHub's check keeps beside what
  // the page held (release 0.5, step 3: a failure seen there once, of a press that showed
  // nothing, left too little to be read); a test that passes leaves nothing and is not slowed.
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: built ? serve : `npm run build && ${serve}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
});
