import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { toString as hastToString } from 'hast-util-to-string';
import type { Element, Root } from 'hast';
import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

import githubLight from 'shiki/themes/github-light.mjs';
import githubDark from 'shiki/themes/github-dark.mjs';

import langTs from 'shiki/langs/typescript.mjs';
import langJs from 'shiki/langs/javascript.mjs';
import langTsx from 'shiki/langs/tsx.mjs';
import langJsx from 'shiki/langs/jsx.mjs';
import langJson from 'shiki/langs/json.mjs';
import langBash from 'shiki/langs/bash.mjs';
import langPy from 'shiki/langs/python.mjs';
import langSql from 'shiki/langs/sql.mjs';
import langHtml from 'shiki/langs/html.mjs';
import langCss from 'shiki/langs/css.mjs';
import langMd from 'shiki/langs/markdown.mjs';
import langYaml from 'shiki/langs/yaml.mjs';
import langAstro from 'shiki/langs/astro.mjs';
import langGo from 'shiki/langs/go.mjs';
import langRust from 'shiki/langs/rust.mjs';
import langDiff from 'shiki/langs/diff.mjs';

export interface TocItem {
  id: string;
  text: string;
  depth: 2 | 3;
}

export interface RenderedMarkdown {
  html: string;
  toc: TocItem[];
}

const LANG_ALIASES: Record<string, string> = {
  ts: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  tsx: 'tsx',
  jsx: 'jsx',
  json: 'json',
  jsonc: 'json',
  sh: 'bash',
  shell: 'bash',
  bash: 'bash',
  zsh: 'bash',
  py: 'python',
  python: 'python',
  sql: 'sql',
  html: 'html',
  css: 'css',
  md: 'markdown',
  markdown: 'markdown',
  yml: 'yaml',
  yaml: 'yaml',
  astro: 'astro',
  go: 'go',
  golang: 'go',
  rs: 'rust',
  rust: 'rust',
  diff: 'diff',
};

let highlighterPromise: Promise<HighlighterCore> | null = null;

async function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: [githubLight, githubDark],
      langs: [
        langTs,
        langJs,
        langTsx,
        langJsx,
        langJson,
        langBash,
        langPy,
        langSql,
        langHtml,
        langCss,
        langMd,
        langYaml,
        langAstro,
        langGo,
        langRust,
        langDiff,
      ],
      engine: createJavaScriptRegexEngine(),
    });
  }
  return highlighterPromise;
}

function buildCodeWrapper(langLabel: string, preElement: Element): Element {
  return {
    type: 'element',
    tagName: 'div',
    properties: { className: ['code-block-wrapper'] },
    children: [
      {
        type: 'element',
        tagName: 'div',
        properties: { className: ['code-block-header'] },
        children: [
          {
            type: 'element',
            tagName: 'span',
            properties: { className: ['font-mono', 'uppercase', 'tracking-wider'] },
            children: [{ type: 'text', value: langLabel || 'text' }],
          },
          {
            type: 'element',
            tagName: 'button',
            properties: {
              type: 'button',
              className: ['copy-code-btn'],
              'data-copy-code': 'true',
              ariaLabel: '复制代码',
            },
            children: [{ type: 'text', value: '复制' }],
          },
        ],
      },
      preElement,
    ],
  };
}

export async function renderMarkdown(markdown: string): Promise<RenderedMarkdown> {
  const toc: TocItem[] = [];
  const highlighter = await getHighlighter();
  const loadedLangs = new Set(highlighter.getLoadedLanguages());

  const rehypeBlogEnhancer = () => {
    return (tree: Root) => {
      const codeNodes: Array<{ parent: Element | Root; index: number; node: Element }> = [];

      visit(tree, 'element', (node: Element, index, parent) => {
        if ((node.tagName === 'h2' || node.tagName === 'h3') && node.properties?.id) {
          const text = hastToString(node).trim();
          if (text) {
            toc.push({
              id: String(node.properties.id),
              text,
              depth: node.tagName === 'h2' ? 2 : 3,
            });
          }
        }

        if (node.tagName === 'a' && typeof node.properties?.href === 'string') {
          const href = node.properties.href;
          if (/^https?:\/\//i.test(href)) {
            node.properties.target = '_blank';
            node.properties.rel = ['noopener', 'noreferrer'];
          }
        }

        if (node.tagName === 'pre' && parent && typeof index === 'number') {
          const firstChild = node.children.find(
            (c): c is Element => c.type === 'element' && c.tagName === 'code'
          );
          if (firstChild) {
            codeNodes.push({ parent: parent as Element | Root, index, node });
          }
        }
      });

      for (const { parent, index, node } of codeNodes) {
        const codeEl = node.children.find(
          (c): c is Element => c.type === 'element' && c.tagName === 'code'
        )!;
        const classNames = Array.isArray(codeEl.properties?.className)
          ? codeEl.properties.className.map(String)
          : [];
        const langClass = classNames.find((c) => c.startsWith('language-'));
        const rawLang = langClass ? langClass.replace('language-', '').toLowerCase() : '';
        const mappedLang = LANG_ALIASES[rawLang] || rawLang;
        const codeText = hastToString(codeEl).replace(/\n$/, '');

        let preElement: Element = node;
        if (mappedLang && loadedLangs.has(mappedLang)) {
          try {
            const hast = highlighter.codeToHast(codeText, {
              lang: mappedLang,
              themes: {
                light: 'github-light',
                dark: 'github-dark',
              },
              defaultColor: 'light',
            });
            const highlightedPre = hast.children.find(
              (c): c is Element => c.type === 'element' && c.tagName === 'pre'
            );
            if (highlightedPre) {
              preElement = highlightedPre;
            }
          } catch {
            // Fallback to unhighlighted pre on unusual syntax edge cases
            preElement = {
              ...node,
              properties: { ...node.properties, className: ['shiki'] },
            };
          }
        } else {
          preElement = {
            ...node,
            properties: { ...node.properties, className: ['shiki'] },
          };
        }

        parent.children[index] = buildCodeWrapper(rawLang || 'text', preElement);
      }
    };
  };

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeBlogEnhancer)
    .use(rehypeStringify)
    .process(markdown || '');

  return {
    html: String(file),
    toc,
  };
}
