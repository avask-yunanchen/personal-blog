export interface PostRecord {
  id: number;
  slug: string;
  title: string;
  summary: string;
  content: string;
  cover_image: string | null;
  category: string;
  tags: string[];
  status: 'draft' | 'published';
  reading_time: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface PostInput {
  slug: string;
  title: string;
  summary: string;
  content: string;
  cover_image?: string | null;
  category: string;
  tags: string[];
  status: 'draft' | 'published';
  published_at?: string | null;
}

export interface MediaRecord {
  id: number;
  r2_key: string;
  filename: string;
  content_type: string;
  size: number;
  created_at: string;
}

export interface SiteSettings {
  site_title: string;
  site_subtitle: string;
  site_author: string;
  site_bio: string;
  about_markdown: string;
  github_url: string;
  email: string;
}

interface RawPostRow {
  id: number;
  slug: string;
  title: string;
  summary: string;
  content: string;
  cover_image: string | null;
  category: string;
  tags_json: string;
  status: 'draft' | 'published';
  reading_time: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

function parseTags(tagsJson: string | null | undefined): string[] {
  if (!tagsJson) return [];
  try {
    const parsed = JSON.parse(tagsJson);
    if (Array.isArray(parsed)) {
      return parsed.map((t) => String(t).trim()).filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}

function mapPostRow(row: RawPostRow): PostRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    content: row.content,
    cover_image: row.cover_image,
    category: row.category,
    tags: parseTags(row.tags_json),
    status: row.status,
    reading_time: row.reading_time,
    created_at: row.created_at,
    updated_at: row.updated_at,
    published_at: row.published_at,
  };
}

export function calculateReadingTime(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[#>*_\-|]/g, ' ');
  const cjkChars = (plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const latinWords = (plain.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
  const minutes = cjkChars / 320 + latinWords / 200;
  return Math.max(1, Math.ceil(minutes));
}

export function normalizeSlug(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9\-\u4e00-\u9fff]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (cleaned) return cleaned;
  return `post-${Date.now().toString(36)}`;
}

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const t of tags) {
    const clean = t.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

const DEFAULT_ABOUT_MARKDOWN = `你好！欢迎来到我的个人博客。

这里是我记录技术探索、架构笔记、开发实践与日常思考的数字花园。

### 本站技术栈

- **前端与边缘渲染**：Astro (SSR) + Tailwind CSS
- **数据与图床**：Cloudflare D1 (SQLite) + Cloudflare R2
- **部署托管**：GitHub 仓库联动 Cloudflare Pages 自动部署

欢迎通过顶部导航或 \`Cmd/Ctrl + K\` 搜索感兴趣的文章，也可以通过 RSS 订阅本站更新。`;

export async function getSiteSettings(
  db: D1Database,
  env?: { SITE_TITLE?: string; SITE_SUBTITLE?: string; SITE_AUTHOR?: string }
): Promise<SiteSettings> {
  const defaults: SiteSettings = {
    site_title: env?.SITE_TITLE || "YunAn's Blog",
    site_subtitle: env?.SITE_SUBTITLE || '记录技术探索、工程实践与生活随想',
    site_author: env?.SITE_AUTHOR || 'YunAn',
    site_bio: '独立开发者 / 技术写作者。用文字沉淀思考，用代码构建工具。',
    about_markdown: DEFAULT_ABOUT_MARKDOWN,
    github_url: 'https://github.com',
    email: '',
  };

  try {
    const { results } = await db.prepare('SELECT key, value FROM site_settings').all<{ key: string; value: string }>();
    for (const row of results || []) {
      if (row.key in defaults && row.value) {
        (defaults as unknown as Record<string, string>)[row.key] = row.value;
      }
    }
  } catch {
    // Fallback gracefully if site_settings table is not yet migrated
  }
  return defaults;
}

export async function updateSiteSettings(db: D1Database, partial: Partial<SiteSettings>): Promise<void> {
  const now = new Date().toISOString();
  const entries = Object.entries(partial).filter(([, v]) => typeof v === 'string');
  if (entries.length === 0) return;

  const stmt = db.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );
  await db.batch(entries.map(([key, value]) => stmt.bind(key, value ?? '', now)));
}

export async function listPublishedPosts(
  db: D1Database,
  options: { page?: number; pageSize?: number; category?: string; tag?: string } = {}
) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 10));
  const offset = (page - 1) * pageSize;

  const conditions: string[] = ["p.status = 'published'"];
  const params: unknown[] = [];

  if (options.category) {
    conditions.push('p.category = ?');
    params.push(options.category);
  }
  if (options.tag) {
    conditions.push('EXISTS (SELECT 1 FROM post_tags pt WHERE pt.post_id = p.id AND pt.tag = ?)');
    params.push(options.tag);
  }

  const whereSql = conditions.join(' AND ');

  const countRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM posts p WHERE ${whereSql}`)
    .bind(...params)
    .first<{ total: number }>();

  const total = Number(countRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const { results } = await db
    .prepare(
      `SELECT p.* FROM posts p
       WHERE ${whereSql}
       ORDER BY COALESCE(p.published_at, p.created_at) DESC, p.id DESC
       LIMIT ? OFFSET ?`
    )
    .bind(...params, pageSize, offset)
    .all<RawPostRow>();

  return {
    posts: (results || []).map(mapPostRow),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function searchPublishedPosts(db: D1Database, query: string, limit = 20) {
  const clean = query.trim();
  if (!clean) return [];

  const pattern = `%${escapeLike(clean)}%`;
  const { results } = await db
    .prepare(
      `SELECT * FROM posts
       WHERE status = 'published'
         AND (
           title LIKE ? ESCAPE '\\'
           OR summary LIKE ? ESCAPE '\\'
           OR content LIKE ? ESCAPE '\\'
           OR category LIKE ? ESCAPE '\\'
           OR tags_json LIKE ? ESCAPE '\\'
         )
       ORDER BY
         CASE WHEN title LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END,
         COALESCE(published_at, created_at) DESC
       LIMIT ?`
    )
    .bind(pattern, pattern, pattern, pattern, pattern, pattern, limit)
    .all<RawPostRow>();

  const lowerQ = clean.toLowerCase();
  return (results || []).map((row) => {
    const post = mapPostRow(row);
    const plain = post.content.replace(/[#>*`_\-\[\]()!]/g, ' ').replace(/\s+/g, ' ').trim();
    const idx = plain.toLowerCase().indexOf(lowerQ);
    let snippet = post.summary;
    if (idx !== -1) {
      const start = Math.max(0, idx - 40);
      const end = Math.min(plain.length, idx + clean.length + 80);
      snippet = (start > 0 ? '...' : '') + plain.slice(start, end) + (end < plain.length ? '...' : '');
    }
    return {
      id: post.id,
      slug: post.slug,
      title: post.title,
      summary: snippet || post.summary,
      category: post.category,
      tags: post.tags,
      published_at: post.published_at || post.created_at,
      reading_time: post.reading_time,
    };
  });
}

export async function getPostBySlug(db: D1Database, slug: string, includeDraft = false): Promise<PostRecord | null> {
  const sql = includeDraft
    ? 'SELECT * FROM posts WHERE slug = ? LIMIT 1'
    : "SELECT * FROM posts WHERE slug = ? AND status = 'published' LIMIT 1";
  const row = await db.prepare(sql).bind(slug).first<RawPostRow>();
  return row ? mapPostRow(row) : null;
}

export async function getPostById(db: D1Database, id: number): Promise<PostRecord | null> {
  const row = await db.prepare('SELECT * FROM posts WHERE id = ? LIMIT 1').bind(id).first<RawPostRow>();
  return row ? mapPostRow(row) : null;
}

export async function getAdjacentPosts(db: D1Database, post: PostRecord) {
  const refDate = post.published_at || post.created_at;
  const prevRow = await db
    .prepare(
      `SELECT slug, title FROM posts
       WHERE status = 'published'
         AND (COALESCE(published_at, created_at) < ? OR (COALESCE(published_at, created_at) = ? AND id < ?))
       ORDER BY COALESCE(published_at, created_at) DESC, id DESC
       LIMIT 1`
    )
    .bind(refDate, refDate, post.id)
    .first<{ slug: string; title: string }>();

  const nextRow = await db
    .prepare(
      `SELECT slug, title FROM posts
       WHERE status = 'published'
         AND (COALESCE(published_at, created_at) > ? OR (COALESCE(published_at, created_at) = ? AND id > ?))
       ORDER BY COALESCE(published_at, created_at) ASC, id ASC
       LIMIT 1`
    )
    .bind(refDate, refDate, post.id)
    .first<{ slug: string; title: string }>();

  return {
    prev: prevRow ?? null,
    next: nextRow ?? null,
  };
}

export async function listCategoriesWithCounts(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT category AS name, COUNT(*) AS count
       FROM posts
       WHERE status = 'published'
       GROUP BY category
       ORDER BY count DESC, category ASC`
    )
    .all<{ name: string; count: number }>();
  return results || [];
}

export async function listTagsWithCounts(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT pt.tag AS name, COUNT(*) AS count
       FROM post_tags pt
       INNER JOIN posts p ON p.id = pt.post_id
       WHERE p.status = 'published'
       GROUP BY pt.tag
       ORDER BY count DESC, pt.tag ASC`
    )
    .all<{ name: string; count: number }>();
  return results || [];
}

export async function getArchivesByYear(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT id, slug, title, category, tags_json, reading_time, published_at, created_at
       FROM posts
       WHERE status = 'published'
       ORDER BY COALESCE(published_at, created_at) DESC, id DESC`
    )
    .all<RawPostRow>();

  const groups = new Map<string, PostRecord[]>();
  for (const row of results || []) {
    const post = mapPostRow(row);
    const dateStr = post.published_at || post.created_at;
    const year = dateStr.slice(0, 4) || '未知';
    const list = groups.get(year) ?? [];
    list.push(post);
    groups.set(year, list);
  }
  return Array.from(groups.entries()).map(([year, posts]) => ({ year, posts }));
}

export async function listAllPostsAdmin(
  db: D1Database,
  options: { status?: string; query?: string } = {}
): Promise<PostRecord[]> {
  const conditions: string[] = ['1 = 1'];
  const params: unknown[] = [];

  if (options.status === 'published' || options.status === 'draft') {
    conditions.push('status = ?');
    params.push(options.status);
  }
  if (options.query?.trim()) {
    const pattern = `%${escapeLike(options.query.trim())}%`;
    conditions.push("(title LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern, pattern);
  }

  const { results } = await db
    .prepare(
      `SELECT * FROM posts
       WHERE ${conditions.join(' AND ')}
       ORDER BY updated_at DESC, id DESC`
    )
    .bind(...params)
    .all<RawPostRow>();

  return (results || []).map(mapPostRow);
}

async function syncPostTags(db: D1Database, postId: number, tags: string[]) {
  await db.prepare('DELETE FROM post_tags WHERE post_id = ?').bind(postId).run();
  if (tags.length === 0) return;
  const insertStmt = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (?, ?)');
  await db.batch(tags.map((tag) => insertStmt.bind(postId, tag)));
}

export async function createPost(db: D1Database, input: PostInput): Promise<PostRecord> {
  const now = new Date().toISOString();
  const slug = normalizeSlug(input.slug || input.title);
  const tags = normalizeTags(input.tags || []);
  const readingTime = calculateReadingTime(input.content);
  const publishedAt =
    input.status === 'published' ? input.published_at || now : input.published_at || null;

  const result = await db
    .prepare(
      `INSERT INTO posts (
        slug, title, summary, content, cover_image, category, tags_json, status, reading_time, created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      slug,
      input.title.trim(),
      (input.summary || '').trim(),
      input.content,
      input.cover_image?.trim() || null,
      (input.category || '未分类').trim() || '未分类',
      JSON.stringify(tags),
      input.status,
      readingTime,
      now,
      now,
      publishedAt
    )
    .run();

  const postId = Number(result.meta.last_row_id);
  await syncPostTags(db, postId, tags);
  const created = await getPostById(db, postId);
  if (!created) throw new Error('Failed to retrieve created post');
  return created;
}

export async function updatePost(db: D1Database, id: number, input: Partial<PostInput>): Promise<PostRecord | null> {
  const existing = await getPostById(db, id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextTitle = input.title !== undefined ? input.title.trim() : existing.title;
  const nextSlug = input.slug !== undefined ? normalizeSlug(input.slug || nextTitle) : existing.slug;
  const nextSummary = input.summary !== undefined ? input.summary.trim() : existing.summary;
  const nextContent = input.content !== undefined ? input.content : existing.content;
  const nextCover =
    input.cover_image !== undefined ? input.cover_image?.trim() || null : existing.cover_image;
  const nextCategory =
    input.category !== undefined ? input.category.trim() || '未分类' : existing.category;
  const nextTags = input.tags !== undefined ? normalizeTags(input.tags) : existing.tags;
  const nextStatus = input.status !== undefined ? input.status : existing.status;
  const nextReadingTime = calculateReadingTime(nextContent);

  let nextPublishedAt = existing.published_at;
  if (input.published_at !== undefined) {
    nextPublishedAt = input.published_at || null;
  } else if (nextStatus === 'published' && !existing.published_at) {
    nextPublishedAt = now;
  }

  await db
    .prepare(
      `UPDATE posts
       SET slug = ?, title = ?, summary = ?, content = ?, cover_image = ?,
           category = ?, tags_json = ?, status = ?, reading_time = ?,
           updated_at = ?, published_at = ?
       WHERE id = ?`
    )
    .bind(
      nextSlug,
      nextTitle,
      nextSummary,
      nextContent,
      nextCover,
      nextCategory,
      JSON.stringify(nextTags),
      nextStatus,
      nextReadingTime,
      now,
      nextPublishedAt,
      id
    )
    .run();

  if (input.tags !== undefined) {
    await syncPostTags(db, id, nextTags);
  }

  return getPostById(db, id);
}

export async function deletePost(db: D1Database, id: number): Promise<boolean> {
  await db.prepare('DELETE FROM post_tags WHERE post_id = ?').bind(id).run();
  const res = await db.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
  return Number(res.meta.changes ?? 0) > 0;
}

export async function listMedia(db: D1Database, limit = 100): Promise<MediaRecord[]> {
  const { results } = await db
    .prepare('SELECT * FROM media ORDER BY created_at DESC, id DESC LIMIT ?')
    .bind(limit)
    .all<MediaRecord>();
  return results || [];
}

export async function getMediaById(db: D1Database, id: number): Promise<MediaRecord | null> {
  const row = await db.prepare('SELECT * FROM media WHERE id = ? LIMIT 1').bind(id).first<MediaRecord>();
  return row ?? null;
}

export async function createMediaRecord(
  db: D1Database,
  input: { r2_key: string; filename: string; content_type: string; size: number }
): Promise<MediaRecord> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      'INSERT INTO media (r2_key, filename, content_type, size, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(input.r2_key, input.filename, input.content_type, input.size, now)
    .run();
  const id = Number(res.meta.last_row_id);
  const created = await getMediaById(db, id);
  if (!created) throw new Error('Failed to create media record');
  return created;
}

export async function deleteMediaRecord(db: D1Database, id: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  return Number(res.meta.changes ?? 0) > 0;
}

export async function getAdminStats(db: D1Database) {
  const [pub, draft, media] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS c FROM posts WHERE status = 'published'").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) AS c FROM posts WHERE status = 'draft'").first<{ c: number }>(),
    db.prepare('SELECT COUNT(*) AS c FROM media').first<{ c: number }>(),
  ]);
  return {
    publishedCount: Number(pub?.c ?? 0),
    draftCount: Number(draft?.c ?? 0),
    mediaCount: Number(media?.c ?? 0),
  };
}
