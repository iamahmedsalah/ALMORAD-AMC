'use client';

import {useId, useRef, useState} from 'react';
import {SolarIcon, type SolarName} from '../ui/solar-icon';
import type {ChatDiagram, ChatLink, ChatReply} from '@amc/shared/chat';

const icons: Record<ChatLink['kind'], SolarName> = {
  page: 'link-round-linear', source: 'document-text-linear', image: 'gallery-linear', video: 'videocamera-record-linear',
};

const linkIsAllowed = (link: ChatLink) => link.kind === 'source'
  ? /^https:\/\//i.test(link.href)
  : /^\/(?:ar|en|studio)\//.test(link.href) && !/[\\\s]/.test(link.href);

function Workflow({diagram, ar}: {diagram: ChatDiagram; ar: boolean}) {
  const id = `mc-flow-${useId().replace(/[^\w-]/g, '')}`;
  const started = useRef(false);
  const [svg, setSvg] = useState('');
  const [pending, setPending] = useState(false);

  async function render() {
    if (started.current) return;
    started.current = true;
    setPending(true);
    try {
      const {default: mermaid} = await import('mermaid');
      mermaid.initialize({startOnLoad: false, securityLevel: 'strict', flowchart: {htmlLabels: false}, fontFamily: 'inherit'});
      const nodes = diagram.steps.map((step, i) => `n${i}["${step.replace(/["<>&#`]/g, '')}"]`);
      const {svg} = await mermaid.render(id, `flowchart TD\n${nodes.join(' --> ')}`);
      setSvg(svg);
    } catch {
      // The ordered list remains available if the diagram fails to render.
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="mc-workflow" onToggle={event => {if (event.currentTarget.open) void render();}}>
      <summary><SolarIcon name="diagram-up-linear"/>{diagram.title}</summary>
      {pending && <p role="status">{ar ? 'جارٍ رسم المخطط…' : 'Drawing workflow…'}</p>}
      {svg && <div className="mc-workflow-svg" aria-hidden="true" dangerouslySetInnerHTML={{__html: svg}}/>}
      <ol className={svg ? 'sr-only' : undefined}>{diagram.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
    </details>
  );
}

export function ChatAttachments({reply, ar}: {reply: ChatReply; ar: boolean}) {
  const opensIn = ar ? 'يفتح في تبويب جديد' : 'Opens in a new tab';
  return (
    <>
      {reply.links?.length ? <div className="mc-links">
        {reply.links.filter(linkIsAllowed).map(link => {
          const sameTab = link.kind === 'page' && /^\/(?:ar|en)\/booking\/manage$/.test(link.href);
          return <a key={link.href} className="mc-resource" href={link.href}
            target={sameTab ? undefined : '_blank'} rel={sameTab ? undefined : 'noopener noreferrer'}
            aria-label={sameTab ? link.label : `${link.label} · ${opensIn}`} title={sameTab ? undefined : opensIn}>
            {link.kind === 'image' && (
              // Studio illustrations are already optimized WebP assets served directly.
              // eslint-disable-next-line @next/next/no-img-element
              <img className="mc-resource-image" src={link.href} width={320} height={150} loading="lazy" decoding="async" alt=""/>
            )}
            <span className="mc-resource-row">
              <SolarIcon name={sameTab ? 'lock-keyhole-linear' : icons[link.kind]}/><bdi>{link.label}</bdi>
              {!sameTab && <SolarIcon name="arrow-right-up-linear"/>}
            </span>
          </a>
        })}
      </div> : null}
      {reply.diagram && <Workflow diagram={reply.diagram} ar={ar}/>}
    </>
  );
}
