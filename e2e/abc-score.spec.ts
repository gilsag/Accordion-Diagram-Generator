import { test, expect, openApp, openTool, closeToolsSheet, isPhone } from "./fixtures";

/* A tune in F with a slowdown written inside it: its score names the notes in
 * F (B♭, not B) and marks the notes as they are played. */
const TUNE = `X:1
T:Score follows playback
M:4/4
L:1/4
Q:1/4=150
K:F
B c d e | f e d c | [Q:1/4=60] B4 | A G F2 |]
`;

test("the ABC Player's score names notes in the key and follows playback", async ({ page }) => {
  test.skip(isPhone(page), "The note names setting is reached from the desktop toolbar");
  await openApp(page);
  await openTool(page, "ABC Player");
  const editor = page.locator("textarea.abc-textarea");
  if (!(await editor.isVisible())) await page.getByRole("button", { name: /ABC editor/ }).click();
  await editor.fill(TUNE);
  await closeToolsSheet(page);
  await page.locator(".topbar").getByRole("button", { name: "Show notation" }).click();
  const notation = page.locator(".workspace-inspector .rendered-abc");
  await expect(notation.locator("svg [data-written-note]").first()).toBeVisible();

  await page
    .locator(".topbar-secondary")
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Music notation", exact: false }).click();
  await page.getByLabel("Show note names below notes").check();
  await expect(notation.locator("svg .abcjs-annotation").filter({ hasText: /^B♭$/ })).toHaveCount(
    2,
  );
  await page.keyboard.press("Escape");

  const bar = page.locator(".playback-bar");
  await bar.locator(".playback-bar-play").click();
  await expect
    .poll(() => notation.locator("svg .score-note-sounding").count(), { timeout: 15_000 })
    .toBeGreaterThan(0);
  // The slowdown holds the long B♭ (the ninth written note) for 4 s.
  await expect(
    notation.locator("svg .score-note-sounding[data-written-note='0.0.8']").first(),
  ).toBeVisible({ timeout: 10_000 });
  await bar.getByRole("button", { name: "Pause" }).click();
  await expect(notation.locator("svg .score-note-sounding").first()).toBeVisible();
  await bar.getByRole("button", { name: "Stop" }).click();
  await expect(notation.locator("svg .score-note-sounding")).toHaveCount(0);
});
