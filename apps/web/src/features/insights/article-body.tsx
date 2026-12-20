import Image from 'next/image';
import { Fragment, type ReactNode } from 'react';
import type { Locale } from '@amc/shared';
import type { BlogDocument, BlogNode } from '@amc/shared/blog';
import styles from './article.module.css';

function headingText(node: BlogNode): string {
  if (node.type === 'hardBreak') return ' ';
  return node.text ?? node.content?.map(headingText).join('') ?? '';
}

export function ArticleToc({ content, locale }: { content: BlogDocument; locale: Locale }) {
  const headings = content.content.flatMap((node, index) => {
    if (node.type !== 'heading') return [];
    const label = headingText(node).trim();
    return label ? [{ index, label, level: node.attrs?.level }] : [];
  });
  if (headings.length < 3) return null;
  return (
    <nav className={styles.toc} aria-labelledby="insight-contents">
      <h2 id="insight-contents">{locale === 'ar' ? 'في هذا المقال' : 'In this article'}</h2>
      <ol>
        {headings.map(({ index, label, level }) => (
          <li key={index} data-level={level === 3 ? 3 : 2}>
            <a href={`#section-${index}`}><bdi>{label}</bdi></a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function markedText(node: BlogNode) {
  return node.marks?.reduce<ReactNode>((child, mark) => {
    switch (mark.type) {
      case 'bold': return <strong>{child}</strong>;
      case 'italic': return <em>{child}</em>;
      case 'strike': return <s>{child}</s>;
      case 'underline': return <u>{child}</u>;
      case 'link': {
        const href = mark.attrs?.href;
        return typeof href === 'string' && /^(?:https?:\/\/\S+|\/(?![\/\\])\S*)$/i.test(href)
          ? <a href={href}>{child}</a> : child;
      }
      default: return child;
    }
  }, node.text) ?? node.text;
}

function renderNode(node: BlogNode, key: string, preview: boolean): ReactNode {
  const children = node.content?.map((child, index) => renderNode(child, `${key}-${index}`, preview));
  switch (node.type) {
    case 'paragraph': return <p key={key}>{children}</p>;
    case 'heading': {
      const Heading = node.attrs?.level === 3 ? 'h3' : 'h2';
      return <Heading key={key} id={preview ? undefined : `section-${key}`}>{children}</Heading>;
    }
    case 'bulletList': return <ul key={key}>{children}</ul>;
    case 'orderedList': return <ol key={key} start={typeof node.attrs?.start === 'number' ? node.attrs.start : undefined}>{children}</ol>;
    case 'listItem': return <li key={key}>{children}</li>;
    case 'blockquote': return <blockquote key={key}>{children}</blockquote>;
    case 'hardBreak': return <br key={key} />;
    case 'horizontalRule': return <hr key={key} />;
    case 'text': return <Fragment key={key}>{markedText(node)}</Fragment>;
    case 'image': {
      const { src, alt } = node.attrs ?? {};
      if (typeof src !== 'string' || !/^\/media\/insights\/[\da-f-]{36}$/i.test(src)) return null;
      const url = preview ? `/api/staff/insights/image?id=${src.split('/').pop()}` : src;
      return <Image key={key} src={url} alt={typeof alt === 'string' ? alt : ''} width={1200} height={800} unoptimized />;
    }
    default: return null;
  }
}

export function ArticleBody({ content, preview = false }: { content: BlogDocument; preview?: boolean }) {
  return (
    <div className={styles.body}>
      {content.content.map((node, index) => renderNode(node, String(index), preview))}
    </div>
  );
}
