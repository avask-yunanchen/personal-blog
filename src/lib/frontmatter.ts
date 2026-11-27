import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import type { PostRecord } from './db';

export interface ParsedMarkdownFile {
  title: string;
  slug: string;
  summary: string;
  category: string;
  tags: string[];
  status: 'draft' | 'published';
  cover_image: string;
  published_at: string;
  content: string;
}

/**
 * Parses a Markdown document with optional YAML frontmatter (`--- ... ---`).
 */
export function parseMarkdownWithFrontmatter(raw: string, fallbackFilename = ''): ParsedMarkdownFile {
  const normalized = raw.replace(/\r\n/g, '\n');
  let meta: Record<string, unknown> = {};
  let body = normalized;

  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (match) {
    try {
      const parsed = parseYaml(match[1]);
      if (parsed && typeof parsed === 'object') {
        meta = parsed as Record<string, unknown>;
      }
      body = match[2] ?? '';
    } catch {
      body = normalized;
    }
  }

  const baseName = fallbackFilename.replace(/\.(md|markdown|mdx)$/i, '').trim();
  const firstHeading = body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? '';

  const title = typeof meta.title === 'string' && meta.title.trim()
    ? meta.title.trim()
    : firstHeading || baseName || '未命名文章';

  const slug = typeof meta.slug === 'string' && meta.slug.trim()
    ? meta.slug.trim()
    : baseName;

  const summary = typeof meta.summary === 'string'
    ? meta.summary.trim()
    : typeof meta.description === 'string'
      ? meta.description.trim()
      : '';

  const category = typeof meta.category === 'string' && meta.category.trim()
    ? meta.category.trim()
    : '未分类';

  let tags: string[] = [];
  if (Array.isArray(meta.tags)) {
    tags = meta.tags.map((t) => String(t).trim()).filter(Boolean);
  } else if (typeof meta.tags === 'string') {
    tags = meta.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean);
  }

  const status: 'draft' | 'published' =
    meta.draft === true || meta.status === 'draft' ? 'draft' : 'published';

  const cover_image = typeof meta.cover_image === 'string'
    ? meta.cover_image.trim()
    : typeof meta.cover === 'string'
      ? meta.cover.trim()
      : '';

  const rawDate = meta.published_at ?? meta.date;
  let published_at = '';
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    published_at = rawDate.toISOString();
  } else if (typeof rawDate === 'string' && rawDate.trim()) {
    const parsedDate = new Date(rawDate.trim());
    published_at = Number.isNaN(parsedDate.getTime()) ? '' : parsedDate.toISOString();
  }

  return {
    title,
    slug,
    summary,
    category,
    tags,
    status,
    cover_image,
    published_at,
    content: body.trimStart(),
  };
}

/**
 * Serializes a PostRecord into a standard Markdown document with YAML frontmatter.
 */
export function serializePostToMarkdown(post: PostRecord): string {
  const fm: Record<string, unknown> = {
    title: post.title,
    slug: post.slug,
    category: post.category,
    tags: post.tags,
    status: post.status,
    summary: post.summary,
  };
  if (post.cover_image) {
    fm.cover_image = post.cover_image;
  }
  if (post.published_at) {
    fm.published_at = post.published_at;
  }
  const yamlBlock = stringifyYaml(fm).trim();
  return `---\n${yamlBlock}\n---\n\n${post.content.trimStart()}\n`;
}
