/**
 * InfoQ China - Get article details
 * 获取 InfoQ 文章详情
 */
import { cli, Strategy } from '@jackwener/opencli/registry';
import { CliError } from '@jackwener/opencli/errors';
import type { IPage } from '@jackwener/opencli/types';

cli({
  site: 'infoq',
  name: 'article',
  description: 'Get InfoQ article details by URL or ID',
  domain: 'www.infoq.cn',
  strategy: Strategy.PUBLIC,
  browser: true,
  args: [
    { name: 'url', required: true, positional: true, help: 'Article URL or ID' },
  ],
  columns: ['field', 'value'],
  func: async (page: IPage, args) => {
    let articleUrl = String(args.url);
    
    // If only ID provided, construct full URL
    if (!articleUrl.startsWith('http')) {
      articleUrl = `https://www.infoq.cn/article/${articleUrl}`;
    }

    await page.goto(articleUrl);

    // Wait for article content
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const hasContent = await page.evaluate(`
        document.querySelector('h1, .article-title, [class*="title"]') !== null
      `);
      if (hasContent) break;
      await new Promise(r => setTimeout(r, 300));
    }

    // Extract article details
    const article: any = await page.evaluate(`
      (() => {
        // Title
        const titleSelectors = ['h1', '.article-title', '[class*="article-title"]', '.title'];
        let title = '';
        for (const sel of titleSelectors) {
          const el = document.querySelector(sel);
          if (el) {
            title = el.textContent?.trim();
            if (title) break;
          }
        }
        
        // Author
        const authorSelectors = ['.author', '[class*="author"]', '.author-name'];
        let author = '';
        for (const sel of authorSelectors) {
          const el = document.querySelector(sel);
          if (el) {
            author = el.textContent?.trim();
            if (author) break;
          }
        }
        
        // Publish date
        const dateSelectors = ['.date', '[class*="date"]', '[class*="time"]', 'time'];
        let publishDate = '';
        for (const sel of dateSelectors) {
          const el = document.querySelector(sel);
          if (el) {
            publishDate = el.textContent?.trim() || el.getAttribute('datetime') || '';
            if (publishDate) break;
          }
        }
        
        // Content
        const contentSelectors = ['.article-content', '[class*="content"]', '.article-body', 'article'];
        let content = '';
        for (const sel of contentSelectors) {
          const el = document.querySelector(sel);
          if (el) {
            content = el.textContent?.trim().substring(0, 500);
            if (content) break;
          }
        }
        
        // Summary/Excerpt
        const summarySelectors = ['.summary', '.excerpt', '[class*="summary"]', '[class*="abstract"]'];
        let summary = '';
        for (const sel of summarySelectors) {
          const el = document.querySelector(sel);
          if (el) {
            summary = el.textContent?.trim();
            if (summary) break;
          }
        }
        
        return { title, author, publishDate, summary, content };
      })()
    `);

    if (!article || !article.title) {
      throw new CliError(
        'NO_DATA',
        'Could not retrieve article details',
        'The article may not exist or the page structure has changed'
      );
    }

    // Return as key-value pairs for table display
    return [
      { field: 'Title', value: article.title },
      { field: 'Author', value: article.author || 'N/A' },
      { field: 'Publish Date', value: article.publishDate || 'N/A' },
      { field: 'Summary', value: article.summary || article.content?.substring(0, 200) || 'N/A' },
      { field: 'URL', value: articleUrl },
    ];
  },
});
