# Personal Blog (Astro + Cloudflare Pages + D1 + R2)

一个基于 **Astro SSR** 与 **Cloudflare 全栈服务** 的现代个人博客系统，代码托管于 GitHub 并部署到 Cloudflare Pages。通过内置管理后台 `/admin` 即可在浏览器中实时新增、编辑、草稿/发布切换、删除文章与管理 R2 图床图片，同时支持 `.md` 文档导入与导出备份。

## 核心特性

- **实时内容管理（无需重编译）**：文章存储在 Cloudflare D1（边缘 SQLite），图片存储在 Cloudflare R2，后台保存后立即全站生效。
- **双栏 Markdown 编辑器**：支持 GFM 表格、任务列表、纯 JS 版 Shiki 双主题代码高亮（零 WASM 依赖）、一键复制代码块、右侧粘性目录（TOC）自动高亮跟随。
- **拖拽 / 粘贴传图**：编辑器内直接拖拽或 `Ctrl/Cmd + V` 粘贴图片，自动上传至 R2 并插入 Markdown 图片链接。
- **Markdown 导入与备份不锁死**：支持上传本地 `.md` 文档自动解析 Frontmatter 导入，也支持单篇 `.md` 导出与全站 JSON 备份。
- **完整阅读与 SEO 体验**：深浅色主题切换、响应式排版、分类与标签归档、全局关键词搜索（`Cmd/Ctrl + K`）、动态 `rss.xml`、`sitemap.xml` 与 `robots.txt`。

---

## 1. 本地开发与调试

> 环境要求：Node.js `>= 20.12`

```bash
# 1. 安装依赖
npm install

# 2. 复制本地环境变量配置
cp .dev.vars.example .dev.vars
# 按需修改 .dev.vars 中的 ADMIN_PASSWORD 与 SESSION_SECRET

# 3. 初始化本地 D1 数据库表结构与示例文章
npm run db:migrate:local
npm run db:seed:local

# 4. 启动本地开发服务器（内置模拟 D1 & R2）
npm run dev
```

启动后访问：
- 博客首页：`http://localhost:4321`
- 管理后台：`http://localhost:4321/admin`（默认密码见 `.dev.vars` 中的 `ADMIN_PASSWORD`）

---

## 2. 部署到 Cloudflare Pages（通过 GitHub 仓库）

### 第一步：创建 Cloudflare D1 数据库与 R2 存储桶

在终端登录 Wrangler（或直接在 Cloudflare Dashboard 网页端创建）：

```bash
npx wrangler login
npx wrangler d1 create blog-db
npx wrangler r2 bucket create blog-media
```

将 `d1 create` 输出的 `database_id` 填入项目根目录的 `wrangler.jsonc` 中，然后应用线上数据库迁移：

```bash
npm run db:migrate:remote
# 可选：若希望线上也预置 3 篇示例文章，可执行：
npx wrangler d1 execute blog-db --remote --file=./migrations/0002_seed.sql
```

### 第二步：推送代码到 GitHub

```bash
git init
git add .
git commit -m "feat: initial Astro + Cloudflare D1/R2 personal blog"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

### 第三步：在 Cloudflare Pages 关联 GitHub 仓库

1. 打开 **Cloudflare Dashboard** -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**。
2. 选择你的 GitHub 博客仓库，配置构建参数：
   - **Production branch**：`main`
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
3. 在 Pages 项目的 **Settings -> Environment variables**（Production 与 Preview）添加环境变量：
   - `ADMIN_PASSWORD`：你的强管理员密码
   - `SESSION_SECRET`：至少 32 位随机字符串（用于签名登录 Cookie）
   - `SITE_URL`：你的线上域名，例如 `https://your-blog.pages.dev`（或自定义域名）
4. 在 **Settings -> Functions / Bindings**（或通过 `wrangler.jsonc`）确认绑定：
   - **D1 database binding**：变量名 `DB`，指向 `blog-db`
   - **R2 bucket binding**：变量名 `MEDIA`，指向 `blog-media`
5. 保存后触发一次重新部署，即可通过你的 Pages 域名访问网站！以后每次向 `main` 推送代码，Cloudflare Pages 都会自动重新构建发布。

> **提示**：仓库中还附带了 `.github/workflows/deploy.yml`。如果你更喜欢由 GitHub Actions 自动运行远程 D1 迁移并部署，可在 GitHub 仓库中添加 Secrets（`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`）及 Variable `ENABLE_GH_ACTIONS_DEPLOY=true`。

---

## 3. 日常内容管理指南

1. 访问 `https://你的域名/admin` 并使用 `ADMIN_PASSWORD` 登录。
2. **新增文章**：点击「+ 新建文章」，支持双栏实时预览与直接粘贴/拖拽图片上传到 R2。
3. **导入已有文档**：在控制台点击「快捷导入 .md」或在编辑器点击「导入 .md 文件」，系统会自动解析 YAML Frontmatter（`title`、`slug`、`category`、`tags`、`summary`、`status`）。
4. **编辑与删除**：在文章列表可随时切换「草稿 / 发布」、修改内容或永久删除文章。
5. **图床与备份**：在 `/admin/media` 管理 R2 中的图片资源；在控制台可随时一键导出单篇 `.md` 或全站 JSON 备份。
