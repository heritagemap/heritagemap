import { test, expect, Page, Route } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const fixturesDir = path.join(__dirname, '../fixtures');
const monumentsFixture = JSON.parse(fs.readFileSync(path.join(fixturesDir, 'monuments.json'), 'utf-8'));
const monumentInfoFixture = JSON.parse(fs.readFileSync(path.join(fixturesDir, 'monument-info.json'), 'utf-8'));

// Длинное название, чтобы воспроизвести наезд заголовка на кнопку «Поделиться» (#82).
const longNameInfo = {
  ...monumentInfoFixture,
  name: 'Ансамбль церкви Благовещения Пресвятой Богородицы в селе Богородское',
};

type Box = { x: number; y: number; width: number; height: number };

function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function mockHeritage(page: Page) {
  await page.route(/\/_api\/heritage(?:\/|\?|$)/, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(monumentsFixture),
    });
  });
}

async function mockHeritageInfo(page: Page, body: object) {
  await page.route('**/_api/heritage_info*', async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
}

async function openObject(page: Page): Promise<ReturnType<Page['locator']>> {
  await mockHeritage(page);
  await mockHeritageInfo(page, longNameInfo);

  await page.goto('/lat/55.7522/lon/37.6155/zoom/16/test-1');

  const canvas = page.locator('.mapboxgl-canvas');
  await expect(canvas).toBeVisible({ timeout: 30000 });

  const sidebar = page.locator('aside');
  await expect(sidebar).toBeVisible();
  await expect(sidebar.getByRole('heading', { level: 1 })).toHaveText(longNameInfo.name);
  return sidebar;
}

test.describe('Map overlays vs sidebar (#81, #82, #83)', () => {
  test('title does not overlap share button with a long name (#82)', async ({ page }) => {
    const sidebar = await openObject(page);

    const title = sidebar.getByRole('heading', { level: 1 });
    const share = sidebar.getByRole('button', { name: 'Поделиться ссылкой' });
    const titleBox = await title.boundingBox();
    const shareBox = await share.boundingBox();
    expect(titleBox).not.toBeNull();
    expect(shareBox).not.toBeNull();
    expect(intersects(titleBox!, shareBox!)).toBe(false);
  });

  test('monument search yields to the sidebar (#81)', async ({ page }) => {
    const sidebar = await openObject(page);
    const viewport = page.viewportSize()!;
    const search = page.getByLabel('Поиск по объектам');

    if (viewport.width < 768) {
      // На мобайле панель почти на весь экран: поиск скрыт, пока объект открыт.
      await expect(search).toBeHidden();
    } else {
      // На десктопе поиск сдвинут правее панели и не пересекается с ней.
      const searchBox = await search.boundingBox();
      const sidebarBox = await sidebar.boundingBox();
      expect(searchBox).not.toBeNull();
      expect(sidebarBox).not.toBeNull();
      expect(intersects(searchBox!, sidebarBox!)).toBe(false);
    }
  });

  test('geocoder is reachable right of the sidebar on desktop (#81)', async ({ page }) => {
    test.skip((page.viewportSize()!.width) < 768, 'desktop-only');
    const sidebar = await openObject(page);

    const geocoder = page.locator('.mapboxgl-ctrl-geocoder');
    const geocoderBox = await geocoder.boundingBox();
    const sidebarBox = await sidebar.boundingBox();
    expect(geocoderBox).not.toBeNull();
    expect(sidebarBox).not.toBeNull();
    expect(intersects(geocoderBox!, sidebarBox!)).toBe(false);
  });

  test('monument search keeps a gap below the geocoder without sidebar (#81)', async ({ page }) => {
    await mockHeritage(page);

    await page.goto('/lat/55.7522/lon/37.6155/zoom/16');

    const canvas = page.locator('.mapboxgl-canvas');
    await expect(canvas).toBeVisible({ timeout: 30000 });

    const geocoder = page.locator('.mapboxgl-ctrl-geocoder');
    const search = page.getByLabel('Поиск по объектам');
    await expect(geocoder).toBeVisible();
    await expect(search).toBeVisible();

    const geocoderBox = await geocoder.boundingBox();
    const searchBox = await search.boundingBox();
    expect(geocoderBox).not.toBeNull();
    expect(searchBox).not.toBeNull();
    expect(intersects(geocoderBox!, searchBox!)).toBe(false);
  });
});

test.describe('System dark theme (#86)', () => {
  test.use({ colorScheme: 'dark' });

  test('sidebar text stays dark on the white surface', async ({ page }) => {
    const sidebar = await openObject(page);

    const title = sidebar.getByRole('heading', { level: 1 });
    const color = await title.evaluate((el) => getComputedStyle(el).color);
    // #171717 на белом. Без фикса текст наследовал бы светлый --foreground (#ededed)
    // и был бы нечитаем на белом сайдбаре (контраст 1.17:1).
    expect(color).toBe('rgb(23, 23, 23)');
  });
});
