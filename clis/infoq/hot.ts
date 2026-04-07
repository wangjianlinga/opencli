/**
 * InfoQ China - Hot articles list
 * 获取 InfoQ 中文站热门文章
 */
import { cli, Strategy } from '@jackwener/opencli/registry';
import { CliError } from '@jackwener/opencli/errors';
import type { IPage } from '@jackwener/opencli/types';

cli({
  site: 'infoq',
  name: 'hot',
  description: 'InfoQ hot articles - trending tech content',
  domain: 'www.infoq.cn',
  strategy: Strategy.PUBLIC,
  browser: true,
  args: [
    { name: 'limit', type: 'int', default: 20, help: 'Number of articles (max 50)' },
  ],
  columns: ['rank', 'title', 'summary', 'author', 'views', 'url'],
  func: async (page: IPage, args) => {
    const count = Math.min(Number(args.limit) || 20, 50);

    // Navigate to InfoQ China homepage
    await page.goto('https://www.infoq.cn/');

    // Wait for articles to load (client-side rendered)
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const hasArticles = await page.evaluate(`
        document.querySelectorAll('.article-card, [class*="article"], .content-item').length > 0
      `);
      if (hasArticles) break;
      await new Promise(r => setTimeout(r, 300));
    }

    // Extract article data from DOM
    const articles: any = await page.evaluate(`
      (() => {
        const results = [];
        
        // Try multiple selectors for article cards
        const selectors = [
          '.article-card',
          '.content-item',
          '[class*="article-item"]',
          '.article-list .item',
          'article'
        ];
        
        let elements = [];
        for (const sel of selectors) {
          elements = document.querySelectorAll(sel);
          if (elements.length > 0) break;
        }
        
        // Fallback: look for article links
        if (elements.length === 0) {
          elements = document.querySelectorAll('a[href*="/article/"]');
        }
        
        for (const el of elements) {
          // Try to find title
          const titleEl = el.querySelector('h3, h2, .title, [class*="title"]') || el;
          const title = titleEl.textContent?.trim();
          
          // Try to find link
          const linkEl = el.tagName === 'A' ? el : el.querySelector('a');
          let url = linkEl?.getAttribute('href') || '';
          if (url && !url.startsWith('http')) {
            url = 'https://www.infoq.cn' + url;
          }
          
          // Try to find author
          const authorEl = el.querySelector('.author, [class*="author"], [class*="user"]');
          const author = authorEl?.textContent?.trim() || '';
          
          // Try to find summary/description
          const summaryEl = el.querySelector('.summary, .desc, .description, [class*="summary"], [class*="excerpt"]');
          const summary = summaryEl?.textContent?.trim().substring(0, 150) || '';
          
          // Try to find view count
          const viewsEl = el.querySelector('.views, [class*="view"], [class*="read"]');
          const viewsText = viewsEl?.textContent?.trim() || '';
          const views = parseInt(viewsText.replace(/[^\\d]/g, '')) || 0;
          
          if (title && url) {
            results.push({ title, url, author, summary, views });
          }
        }
        
        return results;
      })()
    `);

    if (!Array.isArray(articles) || articles.length === 0) {
      throw new CliError(
        'NO_DATA',
        'Could not retrieve InfoQ articles',
        'The page structure may have changed or articles failed to load'
      );
    }

    return articles.slice(0, count).map((item: any, i: number) => ({
      rank: i + 1,
      title: item.title,
      summary: item.summary,
      author: item.author,
      views: item.views,
      url: item.url,
    }));
  },
});
