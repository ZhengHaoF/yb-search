import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:3100';
const CHROME =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'test-results';

await mkdir(OUT, { recursive: true });

const failures = [];
function check(condition, message) {
  if (condition) {
    console.log(`PASS ${message}`);
  } else {
    failures.push(message);
    console.error(`FAIL ${message}`);
  }
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: join(OUT, name), fullPage });
  console.log(`SHOT ${name}`);
}

function waitForSearch(page) {
  return page.waitForResponse(
    (response) => response.url().includes('/api/search') && response.request().method() === 'POST',
    { timeout: 30000 },
  );
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

try {
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await desktop.newPage();
  const consoleErrors = [];
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  const homeInput = page.locator('input[aria-label="搜索词"]');

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await homeInput.waitFor();
  check((await page.title()) === 'YB Search', '首页标题为 YB Search');
  check(await page.getByText(/快速聚焦搜索框/).isVisible(), '首页显示快捷键提示');
  await shot(page, '01-home-desktop.png');

  await homeInput.fill('腾讯云');
  await homeInput.press('Enter');
  await page.waitForSelector('[data-testid="search-summary"]', { timeout: 30000 });
  await page.waitForSelector('[data-testid="result-card"]', { timeout: 30000 });
  // 首页 → 结果页有一次约 2 秒的 Sweep 整页转场，等它落定再继续交互
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-sweep'));
  await page.waitForTimeout(1800);
  const summary = await page.locator('[data-testid="search-summary"]').innerText();
  check(summary.includes('标准版'), '结果摘要显示标准版');
  check(new URL(page.url()).searchParams.get('q') === '腾讯云', 'URL 同步查询词');
  check((await page.locator('[data-testid="result-card"]').count()) > 0, '结果卡片渲染');
  check((await page.locator('[data-testid="deeplinks"]').count()) === 0, '标准版不展示子链');
  check((await page.locator('[data-testid="desktop-filters"]').getByText('子链').count()) === 0, '标准版隐藏子链开关');
  const picGroupSizes = await page
    .locator('[data-testid="result-pics"]')
    .evaluateAll((groups) => groups.map((group) => group.children.length));
  check(picGroupSizes.every((size) => size <= 3), '配图最多展示 3 张');
  await shot(page, '02-results-desktop.png', true);

  const filters = page.locator('[data-testid="desktop-filters"]');
  const siteTrigger = page.getByRole('button', { name: /站点：/ });
  const freshnessTrigger = page.getByRole('button', { name: /时效：/ });

  let response = waitForSearch(page);
  await siteTrigger.click();
  const siteDialog = page.getByRole('dialog');
  await siteDialog.waitFor();
  const popoverCheck = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const rect = dialog?.getBoundingClientRect();
    if (!rect) return { visible: false, withinViewport: false, noOverflow: false };
    return {
      visible: rect.width > 0 && rect.height > 0,
      withinViewport: rect.left >= 0 && rect.right <= window.innerWidth,
      noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
    };
  });
  check(
    popoverCheck.visible && popoverCheck.withinViewport && popoverCheck.noOverflow,
    '站点弹层完整可见且不被裁切',
  );
  await page.getByLabel('包含站点域名').fill('tencent.com');
  await siteDialog.getByRole('button', { name: '应用' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await response;
  await page.waitForFunction(() => new URL(location.href).searchParams.get('site') === 'tencent.com');
  const hostnames = await page.locator('[data-testid="result-card"]').evaluateAll((cards) =>
    cards.map((card) => {
      try {
        return new URL(card.querySelector('a').href).hostname;
      } catch {
        return '';
      }
    }),
  );
  check(
    hostnames.length > 0 && hostnames.every((host) => host === 'tencent.com'),
    `站点包含筛选生效（${hostnames.slice(0, 3).join(', ')}）`,
  );

  response = waitForSearch(page);
  await filters.getByRole('button', { name: '重置' }).click();
  await response;
  check(!new URL(page.url()).searchParams.has('site'), '重置清除站点条件');

  response = waitForSearch(page);
  await siteTrigger.click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('radio', { name: '排除站点' }).click();
  await page.getByLabel('要排除的域名').fill('qq.com');
  await page.getByRole('dialog').getByRole('button', { name: '添加' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '应用' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await response;
  check(new URL(page.url()).searchParams.get('site') === 'exclude:qq.com', '站点排除筛选生效');
  response = waitForSearch(page);
  await filters.getByRole('button', { name: '重置' }).click();
  await response;

  response = waitForSearch(page);
  await freshnessTrigger.click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('dialog').getByRole('button', { name: '近7天' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await response;
  await page.waitForFunction(() => new URL(location.href).searchParams.get('freshness') === 'd7');
  check(true, '时效快捷筛选生效并写入 URL');

  response = waitForSearch(page);
  await freshnessTrigger.click();
  await page.getByRole('tab', { name: '日期区间' }).click();
  await page.getByLabel('开始日期').fill('2026-10-01');
  await page.getByLabel('结束日期').fill('2026-10-22');
  await page.getByRole('dialog').getByRole('button', { name: '应用' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await response;
  await page.waitForFunction(
    () => new URL(location.href).searchParams.get('freshness') === '2026-10-01,2026-10-22',
  );
  check(true, '自定义日期区间生效');

  response = waitForSearch(page);
  await freshnessTrigger.click();
  await page.getByRole('tab', { name: '相对时间' }).click();
  await page.getByLabel('数量').fill('3');
  await page.getByLabel('时间单位').selectOption('m');
  await page.getByRole('dialog').getByRole('button', { name: '应用' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await response;
  await page.waitForFunction(() => new URL(location.href).searchParams.get('freshness') === 'm3');
  check(true, '自定义相对时间生效');

  response = waitForSearch(page);
  await freshnessTrigger.click();
  await page.getByRole('tab', { name: '指定日期' }).click();
  await page.getByLabel('指定日期').fill('2026-10-20');
  await page.getByRole('dialog').getByRole('button', { name: '应用' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await response;
  await page.waitForFunction(
    () => new URL(location.href).searchParams.get('freshness') === '2026-10-20',
  );
  check(true, '自定义单日生效');

  response = waitForSearch(page);
  await filters.getByRole('button', { name: '重置' }).click();
  await response;

  response = waitForSearch(page);
  await filters.getByRole('radio', { name: '网页' }).click();
  await response;
  response = waitForSearch(page);
  await page.getByRole('combobox', { name: '垂直领域' }).click();
  await page.getByRole('option', { name: '新闻' }).click();
  await response;
  response = waitForSearch(page);
  await page.getByRole('combobox', { name: '返回条数' }).click();
  await page.getByRole('option', { name: '10 条' }).click();
  await response;

  const filteredUrl = new URL(page.url());
  check(
    filteredUrl.searchParams.get('mode') === '0' &&
      filteredUrl.searchParams.get('industry') === 'news' &&
      filteredUrl.searchParams.get('cnt') === '10',
    '模式/领域/条数写入 URL',
  );
  const filteredCount = await page.locator('[data-testid="result-card"]').count();
  check(filteredCount <= 10, `条数限制生效（${filteredCount} ≤ 10）`);
  await shot(page, '03-filters-desktop.png', true);

  await page.goto(
    `${BASE}/?q=腾讯云&freshness=d7&industry=news&cnt=10&mode=0&site=exclude:qq.com`,
    { waitUntil: 'domcontentloaded' },
  );
  await page.waitForSelector('[data-testid="search-summary"]', { timeout: 30000 });
  const industryTriggerText = await page.getByRole('combobox', { name: '垂直领域' }).innerText();
  const cntTriggerText = await page.getByRole('combobox', { name: '返回条数' }).innerText();
  const modeActive = await page.evaluate(() => {
    const els = [...document.querySelectorAll('[data-testid="desktop-filters"] button')];
    const hit = els.find((el) => el.textContent.trim() === '网页' && (el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true' || el.dataset.state === 'active' || el.hasAttribute('data-checked')));
    return hit ? hit.textContent.trim() : '';
  });
  const siteLabel = await siteTrigger.innerText();
  check(
    industryTriggerText.includes('新闻') &&
      cntTriggerText.includes('10 条') &&
      modeActive === '网页' &&
      siteLabel.includes('排除'),
    '直达 URL 后筛选完整还原',
  );

  await page.route('**/api/search', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        query: '无结果测试',
        version: 'standard',
        results: [],
        count: 0,
        elapsedMs: 12,
        requestId: 'empty-req',
      }),
    }),
  );
  const headerInput = page.locator('input[aria-label="搜索词"]');
  await headerInput.fill('无结果测试');
  await headerInput.press('Enter');
  await page.locator('[data-testid="empty-state"]').waitFor({ timeout: 15000 });
  check(true, '0 结果空状态展示');
  await shot(page, '04-empty-desktop.png');
  await page.unroute('**/api/search');

  await page.route('**/api/search', (route) =>
    route.fulfill({
      status: 502,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'TEST_UPSTREAM_ERROR', message: '模拟上游错误', requestId: 'test-req-123' },
      }),
    }),
  );
  await headerInput.fill('错误测试');
  await headerInput.press('Enter');
  await page.locator('[data-testid="error-card"]').waitFor({ timeout: 15000 });
  check((await page.locator('[data-testid="error-card"]').innerText()).includes('test-req-123'), '错误态展示 RequestId');
  await page.locator('[data-testid="copy-request-id"]').click();
  await page.waitForTimeout(200);
  check((await page.locator('[data-testid="copy-request-id"]').innerText()) === '已复制', 'RequestId 可复制');
  await shot(page, '05-error-desktop.png');
  await page.unroute('**/api/search');

  response = waitForSearch(page);
  await page.locator('[data-testid="error-card"]').getByRole('button', { name: '重试' }).click();
  await response;
  await page.waitForSelector('[data-testid="search-summary"]', { timeout: 30000 });
  check(true, '错误后可重试');

  const mockTitleResponse = (title) => ({
    query: title,
    version: 'standard',
    results: [
      {
        title,
        url: `https://example.com/${encodeURIComponent(title)}`,
        date: '2026-10-22',
        passage: 'mock',
        site: 'Example',
        pics: [],
        deeplinks: [],
      },
    ],
    count: 1,
    elapsedMs: 10,
    requestId: `mock-${title}`,
  });
  await page.route('**/api/search', async (route) => {
    const body = route.request().postDataJSON();
    if (body.query === '慢查询') {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockTitleResponse('慢查询结果')),
        });
      } catch {
        // 客户端已取消该请求
      }
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockTitleResponse('快查询结果')),
    });
  });
  await headerInput.fill('慢查询');
  await headerInput.press('Enter');
  await page.locator('[data-testid="skeleton-card"]').first().waitFor({ timeout: 5000 });
  check(true, '加载时展示骨架屏');
  await headerInput.fill('快查询');
  await headerInput.press('Enter');
  await page.waitForSelector('[data-testid="result-card"]', { timeout: 5000 });
  await page.waitForTimeout(1500);
  const latestTitle = await page.locator('[data-testid="result-card"] a').first().innerText();
  check(latestTitle === '快查询结果', '新查询取消旧请求并只渲染最新结果');
  await page.unroute('**/api/search');

  const mockResult = {
    title: '版本能力测试结果',
    url: 'https://example.com/flagship',
    date: '2026-10-22',
    passage: '用于验证旗舰版权威徽标与子链展示。',
    site: 'Example',
    authorityLevel: 5,
    favicon: '',
    pics: [],
    deeplinks: [{ title: '子页 A', url: 'https://example.com/a' }],
  };
  const mockResponse = (version) => ({
    query: '版本测试',
    version,
    results: [
      {
        ...mockResult,
        authorityLevel: version === 'flagship' ? 5 : undefined,
        deeplinks: version === 'flagship' ? mockResult.deeplinks : [],
      },
    ],
    count: 1,
    elapsedMs: 15,
    requestId: `mock-${version}`,
  });

  await page.route('**/api/search', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockResponse('lite')),
    }),
  );
  await headerInput.fill('版本降级测试');
  await headerInput.press('Enter');
  await page.waitForSelector('[data-testid="search-summary"]', { timeout: 15000 });
  const liteHidden =
    (await filters.getByRole('radio', { name: '综合' }).count()) === 0 &&
    (await page.getByRole('combobox', { name: '垂直领域' }).count()) === 0 &&
    (await page.getByRole('combobox', { name: '返回条数' }).count()) === 0 &&
    (await filters.getByText('子链').count()) === 0;
  check(liteHidden, '极速版隐藏模式/领域/条数/子链');
  const liteUrl = new URL(page.url());
  check(
    !liteUrl.searchParams.has('mode') &&
      !liteUrl.searchParams.has('industry') &&
      !liteUrl.searchParams.has('cnt'),
    '极速版自动清理不支持的筛选',
  );
  await page.unroute('**/api/search');

  const mockBodies = [];
  await page.route('**/api/search', (route) => {
    mockBodies.push(route.request().postDataJSON());
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockResponse('flagship')),
    });
  });
  await headerInput.fill('旗舰版测试');
  await headerInput.press('Enter');
  await page.waitForSelector('[data-testid="authority"]', { timeout: 15000 });
  check(await page.locator('[data-testid="authority"]').isVisible(), '旗舰版展示权威徽标');
  check(await page.locator('[data-testid="deeplink-toggle"]').isVisible(), '旗舰版展示子链');
  await page.locator('[data-testid="deeplink-toggle"]').click();
  check(await page.locator('[data-testid="deeplink-list"]').isVisible(), '子链可展开');
  await shot(page, '06a-flagship-mock.png');
  response = waitForSearch(page);
  await filters.getByRole('button', { name: /子链/ }).click();
  await response;
  check(mockBodies.at(-1)?.deeplinks === false, '关闭子链开关后请求参数为 false');
  await page.unroute('**/api/search');

  await page.getByRole('link', { name: '返回首页' }).click();
  await homeInput.waitFor();
  await page.waitForTimeout(450);
  check((await page.locator('[data-testid="recent-list"] button').count()) > 0, '首页展示最近搜索');
  await shot(page, '06-home-with-recent.png');

  await page.keyboard.press('/');
  check(
    await homeInput.evaluate((element) => element === document.activeElement),
    '/ 快捷键聚焦搜索框',
  );
  await homeInput.fill('临时输入');
  await homeInput.press('Escape');
  check((await homeInput.inputValue()) === '', 'Esc 清空搜索框');

  await page.goBack();
  await page.waitForSelector('[data-testid="search-summary"]', { timeout: 30000 });
  check(new URL(page.url()).searchParams.has('q'), '浏览器后退恢复搜索结果');

  // 过滤资源加载失败与引擎快照跨域图片副本的 CORS 提示（引擎固有行为，失败时自动跳过该图）
  const meaningfulErrors = consoleErrors.filter(
    (message) => !/Failed to load resource|net::ERR|Access to image .* has been blocked by CORS policy/.test(message),
  );
  check(meaningfulErrors.length === 0, `无前端控制台错误${meaningfulErrors.length ? `：${meaningfulErrors[0]}` : ''}`);

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(BASE, { waitUntil: 'networkidle' });
  await mobilePage.locator('input[aria-label="搜索词"]').waitFor();
  await shot(mobilePage, '07-home-mobile.png');
  await mobilePage.goto(`${BASE}/?q=腾讯云&freshness=d7&cnt=10`, {
    waitUntil: 'domcontentloaded',
  });
  await mobilePage.waitForSelector('[data-testid="search-summary"]', { timeout: 30000 });
  check(await mobilePage.locator('[data-testid="mobile-filter-toggle"]').getByRole('button').isVisible(), '移动端筛选按钮可见');
  const overflow = await mobilePage.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  check(!overflow, '移动端无横向溢出');
  await shot(mobilePage, '08-results-mobile.png', true);

  await mobilePage.locator('[data-testid="mobile-filter-toggle"]').getByRole('button').click();
  await mobilePage.getByRole('dialog').waitFor();
  await shot(mobilePage, '09-filters-mobile.png');
  const mobileResponse = waitForSearch(mobilePage);
  await mobilePage.getByRole('dialog').getByRole('combobox', { name: '返回条数' }).click();
  await mobilePage.getByRole('option', { name: '20 条' }).click();
  await mobileResponse;
  check(!new URL(mobilePage.url()).searchParams.has('cnt'), '移动端筛选抽屉可用');
  await mobilePage.getByRole('dialog').getByRole('button', { name: '完成' }).click();
  await mobilePage.getByRole('dialog').waitFor({ state: 'detached' });

  await desktop.close();
  await mobile.close();
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\n${failures.length} 项失败：`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('\n全部 UI 验收项通过');
