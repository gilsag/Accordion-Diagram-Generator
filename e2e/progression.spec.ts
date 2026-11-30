import {
  test,
  expect,
  openApp,
  openTool,
  closeToolsSheet,
  recordAudioStarts,
  type Page,
} from "./fixtures";

const rows = (page: Page) => page.locator(".harmony-progression-list > li");
const chordName = (page: Page, index: number) =>
  rows(page).nth(index).locator(".progression-chord-name strong");

async function loadPreset(page: Page) {
  await openApp(page);
  await openTool(page, "Progression Assistant");
  await page.getByRole("button", { name: "Use preset" }).click();
  await page.getByRole("button", { name: /Load preset/i }).click();
  await expect(rows(page).first()).toBeVisible();
}

test("each chord row moves up, down and is removed with one click", async ({ page }) => {
  await loadPreset(page);
  const before = await rows(page).count();
  expect(before).toBeGreaterThan(2);
  const first = await chordName(page, 0).innerText();
  const second = await chordName(page, 1).innerText();
  await rows(page).nth(1).getByRole("button", { name: "Move chord earlier" }).click();
  await expect(chordName(page, 0)).toHaveText(second);
  await expect(chordName(page, 1)).toHaveText(first);
  await rows(page).nth(0).getByRole("button", { name: "Move chord later" }).click();
  await expect(chordName(page, 0)).toHaveText(first);
  await rows(page).nth(0).getByRole("button", { name: "Remove chord" }).click();
  await expect(rows(page)).toHaveCount(before - 1);
});

test("the playback bar plays and stops the progression", async ({ page }) => {
  const audioStarts = await recordAudioStarts(page);
  await loadPreset(page);
  await closeToolsSheet(page);
  const bar = page.locator(".playback-bar");
  const play = bar.getByRole("button", { name: "Play" });
  await play.click();
  await expect.poll(audioStarts, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(play, "Play is disabled while the progression plays").toBeDisabled();
  await bar.getByRole("button", { name: "Stop" }).click();
  await expect(play).toBeEnabled();
  // Nothing new starts once stopped.
  await page.waitForTimeout(200);
  const afterStop = await audioStarts();
  await page.waitForTimeout(1500);
  expect(await audioStarts()).toBe(afterStop);
});

test("presets with secondary dominants and minor-key numerals load", async ({ page }) => {
  await openApp(page);
  await openTool(page, "Progression Assistant");
  await page.getByRole("button", { name: "Use preset" }).click();
  const preset = page.locator("select:has(option[value='bird-blues'])");
  for (const [id, chords] of [
    ["bird-blues", 12],
    ["coltrane-changes", 7],
    ["andalusian-cadence", 4],
    ["folia", 9],
  ] as const) {
    await preset.selectOption(id);
    await expect(page.getByText(/Unsupported/i)).toHaveCount(0);
    await page.getByRole("button", { name: /Load preset/i }).click();
    await expect(rows(page)).toHaveCount(chords);
  }
  // Bird Blues in C: the fifth chord is V7/IV, which is C7.
  await preset.selectOption("bird-blues");
  await page.getByRole("button", { name: /Load preset/i }).click();
  await expect(chordName(page, 4)).toHaveText("C7");
});

test("in root position every chord has its root on a bass button", async ({ page }) => {
  await openApp(page);
  await openTool(page, "Progression Assistant");
  await page.getByRole("button", { name: "Use preset" }).click();
  await page.locator("select:has(option[value='fifties'])").selectOption("fifties");
  await page.getByRole("button", { name: /Load preset/i }).click();
  await expect(page.locator(".progression-chord-recipe")).toHaveText([
    "C bass + C major",
    "A bass + A minor",
    "F bass + F major",
    "G bass + G major",
  ]);
  await page.getByRole("button", { name: "Any bass", exact: true }).click();
  await expect(page.locator(".progression-chord-recipe").first()).not.toHaveText(
    "C bass + C major",
  );
});

/* Dm(maj9) → Dm9 → Dm6: compare the first chord's options while the other
 * two stay as they are, loop them, add a melody, and see the moving voice. */
test("compare this chord holds the others, loops, and plays a melody", async ({ page }) => {
  const audioStarts = await recordAudioStarts(page);
  await openApp(page);
  await openTool(page, "Progression Assistant");
  for (const pattern of ["minorMajor9", "minor9", "minor6"]) {
    await page.locator(".progression-add-grid select").nth(0).selectOption("D");
    await page.locator(".progression-add-grid select").nth(1).selectOption(pattern);
    await page.getByRole("button", { name: "Add chord" }).click();
  }
  await expect(rows(page)).toHaveCount(3);
  // Any bass gives Dm(maj9) several realizations at the default hand span.
  await page.getByRole("button", { name: "Any bass", exact: true }).click();
  const recipe = (index: number) => rows(page).nth(index).locator(".progression-chord-recipe");
  const others = [await recipe(1).innerText(), await recipe(2).innerText()];

  await rows(page)
    .nth(0)
    .getByRole("button", { name: /Compare the options for/ })
    .click();
  await expect(page.locator(".progression-compare-banner")).toContainText("Comparing");
  const tried = new Set([await recipe(0).innerText()]);
  for (let step = 0; step < 3; step += 1) {
    await rows(page).nth(0).getByRole("button", { name: "Next realization" }).click();
    tried.add(await recipe(0).innerText());
    expect(await recipe(1).innerText()).toBe(others[0]);
    expect(await recipe(2).innerText()).toBe(others[1]);
  }
  expect(tried.size, "stepping changes the compared chord").toBeGreaterThan(1);

  await page.locator("textarea.progression-melody").fill("A2 G2 | F4 | E4 |");
  await expect(page.locator(".progression-melody ~ p[role=status]")).toHaveCount(0);
  await closeToolsSheet(page);
  const bar = page.locator(".playback-bar");
  await bar.getByRole("button", { name: "Play" }).click();
  await expect.poll(audioStarts, { timeout: 15_000 }).toBeGreaterThan(0);
  // A pass of three block chords lasts well under three seconds; the loop
  // keeps playing.
  await page.waitForTimeout(4000);
  await expect(bar.getByRole("button", { name: "Play" })).toBeDisabled();
  await bar.getByRole("button", { name: "Stop" }).click();
  await expect(bar.getByRole("button", { name: "Play" })).toBeEnabled();
});
