// Build-time fetch of the FAQ content from the "Wedding FAQs" Notion database.
//
// Notion is the source of truth, edited by Jillian & Matt. This runs only at build
// time (the site is static), so changes appear after a rebuild — see the scheduled
// rebuild in .github/workflows/faq-rebuild.yml.
//
// Returns null when the env vars are missing or anything goes wrong, so the caller
// (src/pages/faq.astro) can fall back to the committed markdown and never ship a
// broken page.
import { Client } from '@notionhq/client';

export interface NotionFaq {
  id: string;
  order: number;
  category: string;
  categoryOrder: number;
  question: string;
  answerHtml: string;
}

// @notionhq/client v5 uses the data-sources API, so we query by data_source_id
// (not database_id). Get this id from the database — it's the collection:// id.
const TOKEN = import.meta.env.NOTION_TOKEN ?? process.env.NOTION_TOKEN;
const DATA_SOURCE_ID =
  import.meta.env.NOTION_FAQ_DATA_SOURCE_ID ?? process.env.NOTION_FAQ_DATA_SOURCE_ID;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Convert a Notion rich-text array into safe HTML, honouring inline annotations
// (bold/italic/links). Newlines are preserved through escaping: a blank line becomes
// a paragraph break and a remaining single newline becomes a <br>.
function richTextToHtml(rich: any[]): string {
  const inline = (rich ?? [])
    .map((t) => {
      const a = t.annotations ?? {};
      let html = escapeHtml(t.plain_text ?? ''); // keeps newline chars intact
      if (a.code) html = `<code>${html}</code>`;
      if (a.bold) html = `<strong>${html}</strong>`;
      if (a.italic) html = `<em>${html}</em>`;
      const href = t.href ?? t.text?.link?.url;
      if (href) {
        html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
      }
      return html;
    })
    .join('');

  return inline
    .split(/\n[ \t]*\n/) // blank line -> paragraph break
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`) // single newline -> <br>
    .join('');
}

function prop(page: any, name: string): any {
  return page.properties?.[name];
}

export async function getNotionFaqs(): Promise<NotionFaq[] | null> {
  if (!TOKEN || !DATA_SOURCE_ID) {
    console.warn(
      '[notion-faqs] NOTION_TOKEN / NOTION_FAQ_DATA_SOURCE_ID not set — using markdown fallback.',
    );
    return null;
  }

  try {
    const notion = new Client({ auth: TOKEN });
    const results: any[] = [];
    let cursor: string | undefined = undefined;

    do {
      const res: any = await notion.dataSources.query({
        data_source_id: DATA_SOURCE_ID,
        start_cursor: cursor,
        filter: { property: 'Published', checkbox: { equals: true } },
      });
      results.push(...res.results);
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);

    const faqs: NotionFaq[] = results.map((page) => {
      const question =
        prop(page, 'Question')?.title?.map((t: any) => t.plain_text).join('') ?? '';
      const answerHtml = richTextToHtml(prop(page, 'Answer')?.rich_text ?? []);
      return {
        id: page.id,
        order: prop(page, 'Order')?.number ?? 0,
        category: prop(page, 'Category')?.select?.name ?? 'Other',
        categoryOrder: prop(page, 'CategoryOrder')?.number ?? 99,
        question,
        answerHtml,
      };
    });

    const valid = faqs.filter((f) => f.question && f.answerHtml);
    if (valid.length === 0) {
      console.warn('[notion-faqs] Query returned no usable rows — using markdown fallback.');
      return null;
    }
    console.log(`[notion-faqs] Loaded ${valid.length} FAQ(s) from Notion.`);
    return valid;
  } catch (err) {
    console.warn(
      `[notion-faqs] Fetch failed (${(err as Error).message}) — using markdown fallback.`,
    );
    return null;
  }
}
