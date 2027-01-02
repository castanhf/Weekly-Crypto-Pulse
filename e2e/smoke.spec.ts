import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { createSignupToken } from '../lib/signup/signup-token';

const reportsDirectory = path.join(process.cwd(), 'data/reports');
const dailiesDirectory = path.join(process.cwd(), 'data/dailies');

type ReportArtifact = Readonly<{
  report: Readonly<{
    metadata: Readonly<{
      slug: string;
      publishedAt: string;
    }>;
  }>;
}>;

const getLatestReportSlug = (): string => {
  const reportArtifacts = readdirSync(reportsDirectory)
    .filter((fileName) => fileName.endsWith('.json'))
    .map((fileName) => readFileSync(path.join(reportsDirectory, fileName), 'utf-8'))
    .map((rawArtifact) => JSON.parse(rawArtifact) as ReportArtifact)
    .sort((left, right) => {
      const publishedAtSortOrder = right.report.metadata.publishedAt.localeCompare(left.report.metadata.publishedAt);

      if (publishedAtSortOrder !== 0) {
        return publishedAtSortOrder;
      }

      return right.report.metadata.slug.localeCompare(left.report.metadata.slug);
    });

  const latestReport = reportArtifacts[0];
  if (!latestReport) {
    throw new Error('Expected at least one report artifact in data/reports.');
  }

  return latestReport.report.metadata.slug;
};

const getLatestDailySlug = (): string => {
  const latestDailyFile = readdirSync(dailiesDirectory)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort()
    .at(-1);
  if (!latestDailyFile) {
    throw new Error('Expected at least one daily artifact in data/dailies.');
  }

  return latestDailyFile.replace(/\.json$/, '');
};

test('visitors land on the reports, with the first one in view', async ({ page, request }) => {
  const response = await request.get('/?utm_source=x', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers()['location']).toBe('/reports?utm_source=x');

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/');
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/reports$/);
  await expect(page.getByRole('heading', { level: 1, name: 'What moved crypto, and why.' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeInViewport({ ratio: 1 });

  const primaryNavigation = page.getByRole('navigation', { name: 'Primary navigation' });
  await expect(primaryNavigation.getByRole('link', { name: 'Reports' })).toBeVisible();
  await expect(primaryNavigation.getByRole('link', { name: 'Pro' })).toBeVisible();
  await expect(primaryNavigation.getByRole('link', { name: 'Methodology' })).toBeHidden();
  await expect(primaryNavigation.getByRole('link', { name: 'Pricing' })).toHaveCount(0);
});

test('/reports lists report items', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/reports');

  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Reports' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Pro' })).not.toHaveAttribute(
    'aria-current',
    'page'
  );

  const list = page.getByRole('main').getByRole('listitem');
  await expect(list.getByText('Weekly', { exact: true }).first()).toBeVisible();
  await expect(list.getByText('Daily', { exact: true }).first()).toBeVisible();
  await expect(list.getByText(/^(risk-on|risk-off|range-bound|transition)$/i)).toHaveCount(0);

  // 20 reports, with the newsletter form after the third.
  await expect(list).toHaveCount(21);
  await expect(list.nth(3).getByRole('button', { name: 'Get the free report' })).toBeVisible();

  await page.getByRole('link', { name: 'See all reports' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'All reports' })).toBeVisible();
  expect(await list.count()).toBeGreaterThan(200);
  await list.nth(50).getByRole('link').click();
  await expect(page.getByRole('link', { name: 'Back to all reports' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to all reports' }).click();
  await expect(page).toHaveURL(/\/reports\/archive$/);
});

test('/reports/[slug] renders report headings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/reports');

  const firstReportLink = page.locator(`main a[href="/reports/${getLatestReportSlug()}"]`);
  await expect(firstReportLink).toBeVisible();
  await firstReportLink.click();

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /executive summary/i })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Market Snapshot', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Reports' })).toHaveAttribute(
    'aria-current',
    'page'
  );

  await page.getByRole('main').getByRole('link', { name: 'Join the waitlist' }).click();
  await expect(page).toHaveURL(/\/pro$/);
});

test('opening an article from a scrolled list starts at the title, clear of the sticky header', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/reports');

  const articleLink = page.getByRole('main').getByRole('listitem').nth(8).getByRole('heading', { level: 2 }).getByRole('link');
  await articleLink.scrollIntoViewIfNeeded();
  const listScrollY = await page.evaluate(() => window.scrollY);
  expect(listScrollY).toBeGreaterThan(0);

  await articleLink.click();
  await expect(page).toHaveURL(/\/reports\/.+/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // A smooth scroll takes a moment to settle, so poll instead of measuring once.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const headerBox = await page.getByRole('banner').first().boundingBox();
  const titleBox = await page.getByRole('heading', { level: 1 }).boundingBox();
  expect(titleBox!.y).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height);

  await page.goBack();
  await expect(page).toHaveURL(/\/reports$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(listScrollY - 50);
});

test('the back arrow returns to the same place in the list, or to the list after a direct visit', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  const backArrow = page.getByRole('link', { name: 'Back to all reports' });

  await page.goto('/reports');
  await expect(backArrow).toHaveCount(0);
  const articleLink = page.getByRole('main').getByRole('listitem').nth(4).getByRole('heading', { level: 2 }).getByRole('link');
  await articleLink.scrollIntoViewIfNeeded();
  const listScrollY = await page.evaluate(() => window.scrollY);
  await articleLink.click();
  await expect(page).toHaveURL(/\/reports\/.+/);
  await backArrow.click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect.poll(() => page.evaluate((y) => Math.abs(window.scrollY - y), listScrollY)).toBeLessThan(50);

  await page.goto(`/reports/${getLatestDailySlug()}`);
  await backArrow.click();
  await expect(page).toHaveURL(/\/reports$/);
});

test('the Bitcoin page links each move to its report, and Bitcoin reports link back', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/coins/bitcoin');
  await expect(page.getByRole('heading', { level: 1, name: 'Bitcoin: what moved it, and why.' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Bitcoin price from/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'CoinGecko API' })).toBeVisible();

  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Get the free report' })).toHaveCount(1);
  const olderDay = main.locator('details').getByRole('link').first();
  await expect(olderDay).toBeHidden();
  await main.getByText(/^Show \d+ older days$/).click();
  await expect(olderDay).toBeVisible();

  // Every older day has Bitcoin in its headline, so its report links to this page.
  await olderDay.click();
  await expect(page).toHaveURL(/\/reports\/.+/);
  await page.getByRole('link', { name: 'Back to all reports' }).click();
  await expect(page).toHaveURL(/\/coins\/bitcoin$/);
  await page.goForward();
  await page.getByRole('link', { name: 'More on Bitcoin' }).click();
  await expect(page).toHaveURL(/\/coins\/bitcoin$/);

  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 852 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
});

test('/pro takes an email address for the waitlist', async ({ page }) => {
  let sent: unknown;
  await page.route('**/api/subscribe', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, alreadySent: false } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pro');

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Go deeper than the free reports.'
    })
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Pro' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(page.getByRole('link', { name: /buy/i })).toHaveCount(0);

  const main = page.getByRole('main');
  await expect(main.getByText('joining it does not reserve a place')).toBeVisible();
  await expect(main.getByRole('checkbox')).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Join the waitlist' })).toBeInViewport({ ratio: 1 });
  await main.getByLabel('Your email').fill('reader@example.com');
  await main.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(main.getByRole('heading', { name: 'One more step: check your inbox' })).toBeFocused();
  expect(sent).toMatchObject({ email: 'reader@example.com', list: 'waitlist', daily: false });
});

test('checkout is paused: no page renders a Stripe link, a buy link or a price (D-19)', async ({ page, request }) => {
  const paths = ['/pro', '/coins/bitcoin', '/reports', '/reports/archive', `/reports/${getLatestReportSlug()}`, `/reports/${getLatestDailySlug()}`];

  for (const pagePath of paths) {
    const response = await request.get(pagePath);
    expect(response.status(), pagePath).toBe(200);
    expect(await response.text(), pagePath).not.toContain('buy.stripe.com');

    await page.goto(pagePath);
    await expect(page.locator('a[href*="stripe.com"]'), pagePath).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^buy (single|monthly|this week)/i }), pagePath).toHaveCount(0);
    const bodyText = await page.locator('body').innerText();
    expect(bodyText, pagePath).not.toMatch(/one-time|price per issue/i);
    if (pagePath === '/pro') {
      // /pro quotes no market data, so any dollar amount there would be a price.
      expect(bodyText, pagePath).not.toMatch(/\$\d/);
    }
  }
});

test('secondary pages open from the header menu and only activate on their exact routes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const primaryNavigation = page.getByRole('navigation', { name: 'Primary navigation' });
  const openMenu = () => primaryNavigation.getByRole('button', { name: 'Open menu' }).click();

  await page.goto('/reports');
  await openMenu();
  await primaryNavigation.getByRole('link', { name: 'Methodology' }).click();
  await expect(page).toHaveURL(/\/methodology$/);
  await expect(primaryNavigation.getByRole('link', { name: 'Methodology' })).toBeHidden();

  await openMenu();
  await expect(primaryNavigation.getByRole('link', { name: 'Methodology' })).toHaveAttribute('aria-current', 'page');
  await expect(primaryNavigation.getByRole('link', { name: 'Disclaimer' })).not.toHaveAttribute('aria-current', 'page');

  const notFoundResponse = await page.goto('/methodology/not-a-real-page');
  expect(notFoundResponse?.status()).toBe(404);
  await openMenu();
  await expect(primaryNavigation.getByRole('link', { name: 'Methodology' })).not.toHaveAttribute('aria-current', 'page');
});

test('the header stays on one short line on narrow screens', async ({ page }) => {
  for (const width of [320, 375, 393, 1280]) {
    await page.setViewportSize({ width, height: 852 });
    // Article pages carry the back arrow, so their header is the fullest one.
    await page.goto(`/reports/${getLatestReportSlug()}`);
    const headerBox = await page.getByRole('banner').first().boundingBox();
    expect(headerBox!.height, `${width}px`).toBeLessThanOrEqual(64);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
});

test('invalid report slug returns 404 content', async ({ page }) => {
  const response = await page.goto('/reports/not-a-real-report-slug');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Report not found' })).toBeVisible();
});

test('signing up asks the reader to check their inbox and sends where the visit came from', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  let status = 429;
  let sent: unknown;
  await page.route('**/api/subscribe', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status, json: {} });
  });

  // Moving to another page of the site must not lose the source.
  await page.goto('/?utm_source=x');
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Pro' }).click();
  await expect(page).toHaveURL(/\/pro$/);

  const footer = page.getByRole('contentinfo');
  await footer.getByLabel('Your email').fill('reader@example.com');
  await footer.getByRole('button', { name: 'Get the free report' }).click();
  await expect(footer.getByRole('alert')).toHaveText(/wait 10 minutes/i);

  status = 200;
  await footer.getByLabel('Also send me the daily report').check();
  await footer.getByRole('button', { name: 'Get the free report' }).click();
  await expect(footer.getByRole('heading', { name: 'One more step: check your inbox' })).toBeFocused();
  await expect(footer.getByText('reader@example.com')).toBeVisible();
  expect(sent).toEqual({ email: 'reader@example.com', list: 'newsletter', daily: true, topicRef: '', source: 'x' });
});

test('a confirmation link asks for one more tap, and an invalid one offers a new link', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });

  const token = createSignupToken({ list: 'newsletter', email: 'reader@example.com', daily: false, source: 'direct' });
  await page.goto(`/subscribe/confirm/${token}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Ready to confirm?' })).toBeVisible();
  await expect(page.getByText('reader@example.com')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Yes, sign me up' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

  const waitlistToken = createSignupToken({ list: 'waitlist', email: 'reader@example.com', daily: false, source: 'direct' });
  await page.goto(`/subscribe/confirm/${waitlistToken}`);
  await expect(page.getByRole('button', { name: 'Yes, join the waitlist' })).toBeVisible();

  await page.goto('/subscribe/confirm/forged');
  await expect(page.getByRole('main').getByRole('link', { name: 'Ask for a new link here' })).toHaveAttribute('href', '/pro');
  await expect(page.getByRole('heading', { level: 1, name: 'This link does not work.' })).toBeVisible();
  await expect(page.getByLabel('Your email')).toHaveCount(1);

  await page.goto('/subscribe/confirmed');
  await expect(page.getByRole('heading', { level: 1, name: 'You are in.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Read it now' })).toHaveAttribute('href', `/reports/${getLatestReportSlug()}`);

  await page.goto('/subscribe/waitlist');
  await expect(page.getByRole('heading', { level: 1, name: 'You are on the list.' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: 'Get the free report' })).toBeVisible();
});
