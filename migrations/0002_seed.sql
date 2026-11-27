-- Seed sample posts so the blog renders rich content immediately after local or initial setup

INSERT OR IGNORE INTO posts (
  id, slug, title, summary, content, cover_image, category, tags_json, status, reading_time, created_at, updated_at, published_at
) VALUES
(
  1,
  'hello-cloudflare-astro-blog',
  '用 Astro 与 Cloudflare 全栈搭建我的个人博客',
  '基于 Astro SSR、Cloudflare Pages、D1 数据库与 R2 对象存储构建一套无需重新编译即可实时增删文档的个人博客系统。',
  '## 为什么选择 Astro + Cloudflare 全栈？

传统的静态博客每次修改错别字或新增文章都需要重新走一遍 Git Commit 和 CI 构建流程。而通过 **Astro SSR** 配合 **Cloudflare D1** 与 **R2**，我们可以同时拥有极致的边缘访问速度与灵活的实时内容管理体验。

### 核心架构亮点

1. **边缘计算渲染**：Cloudflare Pages Functions 在全球边缘节点按需渲染页面，首屏极快。
2. **D1 关系型存储**：文章正文、标签、分类与草稿状态保存在 SQLite 兼容的 D1 数据库中。
3. **R2 零出口费图床**：编辑器支持直接拖拽/粘贴图片上传到 R2，通过 `/api/media/*` 边缘缓存分发。
4. **文档自由度**：后台支持直接导入本地 `.md` 文件，也支持一键导出全站文章为 Markdown，数据永远掌握在自己手里。

## 代码高亮与一键复制演示

下面是一段在 Cloudflare Workers 环境中安全读取 D1 数据库的 TypeScript 示例：

```ts
export async function listLatestPosts(db: D1Database, limit = 10) {
  const { results } = await db
    .prepare(
      `SELECT id, slug, title, summary, category, published_at
       FROM posts
       WHERE status = ?
       ORDER BY published_at DESC
       LIMIT ?`
    )
    .bind(''published'', limit)
    .all();

  return results;
}
```

## 接下来可以做什么？

- 点击右上角导航栏进入 **管理后台**（默认路由 `/admin`）体验新建、编辑和删除文章。
- 尝试按下 `Cmd + K`（Windows 为 `Ctrl + K`）打开全局实时搜索。
- 切换右上角的太阳/月亮图标感受深浅色主题。',
  NULL,
  '架构笔记',
  '["Astro","Cloudflare","D1","全栈"]',
  'published',
  3,
  '2026-11-20T09:00:00.000Z',
  '2026-11-20T09:00:00.000Z',
  '2026-11-20T09:00:00.000Z'
),
(
  2,
  'markdown-typography-showcase',
  'Markdown 排版与写作规范指南',
  '展示博客对 GFM 表格、任务列表、引用块、行内代码以及多语言代码高亮的完整排版支持。',
  '## 文本排版基础

好的阅读体验源于克制而清晰的版式。本博客正文采用针对中英文混排优化的字距与行高，支持 **加粗**、*斜体*、~~删除线~~ 以及 `行内代码片段`。

> 写作是把网状的思考整理成树状的结构，再变成线性的文字表达。

## 任务清单与列表

- [x] 支持 GitHub Flavored Markdown (GFM)
- [x] 支持右侧目录（TOC）自动生成与滚动高亮
- [x] 支持深浅色模式双主题代码高亮
- [ ] 持续输出高质量技术总结与生活记录

## 表格样式演示

| 组件 | 职责 | 存储/运行位置 |
| --- | --- | --- |
| Astro SSR | 页面路由与 HTML 渲染 | Cloudflare Pages |
| Cloudflare D1 | 文章、标签与媒体索引 | 边缘 SQLite |
| Cloudflare R2 | 图片与附件对象存储 | 边缘对象存储 |

## 多语言代码块

```bash
# 本地应用 D1 数据库迁移与测试数据
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

```python
def reading_time_minutes(text: str, wpm: int = 300) -> int:
    words = len(text.strip())
    return max(1, round(words / wpm))
```',
  NULL,
  '写作指南',
  '["Markdown","排版","指南"]',
  'published',
  2,
  '2026-11-23T14:30:00.000Z',
  '2026-11-23T14:30:00.000Z',
  '2026-11-23T14:30:00.000Z'
),
(
  3,
  'notes-on-building-slowly',
  '关于长期主义与数字花园的一点思考',
  '打造属于自己的个人网站，本质上是在互联网喧嚣之外开辟一片可以沉淀思考的安静角落。',
  '## 为什么我们依然需要个人博客

在社交媒体与短视频流占据注意力的时代，独立博客像是一座安静的书房。它不追求即时的算法推荐，而是让每一篇写下的文章都有稳定的 URL、清晰的归档与可检索的脉络。

### 让知识流动起来

1. **先完成，再完美**：可以先保存为草稿，反复打磨后再点击发布。
2. **保持结构化**：合理使用分类与标签，半年后回顾依然能快速定位。
3. **定期备份**：随时通过后台导出 `.md` 文档，结合 GitHub 仓库实现双重保障。

希望这个小站能陪你记录下更多值得回味的技术实践与生活片段。',
  NULL,
  '随想',
  '["思考","数字花园"]',
  'published',
  2,
  '2026-11-26T18:15:00.000Z',
  '2026-11-26T18:15:00.000Z',
  '2026-11-26T18:15:00.000Z'
);

INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES
  (1, 'Astro'),
  (1, 'Cloudflare'),
  (1, 'D1'),
  (1, '全栈'),
  (2, 'Markdown'),
  (2, '排版'),
  (2, '指南'),
  (3, '思考'),
  (3, '数字花园');
