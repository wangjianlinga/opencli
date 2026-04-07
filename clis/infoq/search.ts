/**
 * InfoQ China - Search articles
 * 搜索 InfoQ 中文站文章
 */
import { cli, Strategy } from '@jackwener/opencli/registry';
import { CliError } from '@jackwener/opencli/errors';
import type { IPage } from '@jackwener/opencli/types';

cli({
  site: 'infoq',
  name: 'search',
  description: 'Search InfoQ articles by keyword',
  domain: 'www.infoq.cn',
  strategy: Strategy.PUBLIC,
  browser: true,
  args: [
    { name: 'query', required: true, positional: true, help: 'Search keyword' },
    { name: 'limit', type: 'int', default: 10, help: 'Number of results' },
  ],
  columns: ['rank', 'title', 'summary', 'author', 'url'],
  func: async (page: IPage, args) => {
    const keyword = String(args.query);
    const count = Math.min(Number(args.limit) || 10, 50);

    // Navigate to search page
    const searchUrl = `https://www.infoq.cn/search/?q=${encodeURIComponent(keyword)}`;
    await page.goto(searchUrl);

    // Wait for search results to load
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const hasResults = await page.evaluate(`
        document.querySelectorAll('.search-result, .result-item, [class*="result"]').length > 0
        || document.querySelectorAll('a[href*="/article/"]').length > 0
      `);
      if (hasResults) break;
      await new Promise(r => setTimeout(r, 300));
    }

    // Extract search results
    const results: any = await page.evaluate(`
      (() => {
        const items = [];
        
        // Try to find result items
        const selectors = [
          '.search-result',
          '.result-item',
          '[class*="search-item"]',
          '.article-item'
        ];
        
        let elements = [];
        for (const sel of selectors) {
          elements = document.querySelectorAll(sel);
          if (elements.length > 0) break;
        }
        
        // Fallback: article links
        if (elements.length === 0) {
          elements = document.querySelectorAll('a[href*="/article/"]');
        }
        
        for (const el of elements) {
          const titleEl = el.querySelector('h3, h2, .title, [class*="title"]') || el;
          const title = titleEl.textContent?.trim();
          
          const linkEl = el.tagName === 'A' ? el : el.querySelector('a');
          let url = linkEl?.getAttribute('href') || '';
          if (url && !url.startsWith('http')) {
            url = 'https://www.infoq.cn' + url;
          }
          
          const authorEl = el.querySelector('.author, [class*="author"]');
          const author = authorEl?.textContent?.trim() || '';
          
          const summaryEl = el.querySelector('.summary, .desc, [class*="desc"]');
          const summary = summaryEl?.textContent?.trim().substring(0, 150) || '';
          
          if (title && url) {
            items.push({ title, url, author, summary });
          }
        }
        
        return items;
      })()
    `);

    if (!Array.isArray(results) || results.length === 0) {
      return []; // Return empty array for no search results
    }

    return results.slice(0, count).map((item: any, i: number) => ({
      rank: i + 1,
      title: item.title,
      summary: item.summary,
      author: item.author,
      url: item.url,
    }));
  },
});
