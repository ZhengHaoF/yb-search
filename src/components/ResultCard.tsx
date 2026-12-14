import { useState } from 'react';
import type { SearchResult } from '@shared/types';
import { GlassBadge } from './liquid-glass/glass-badge';

function toHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(raw?: string): string {
  if (!raw) return '';
  const match = raw.match(/^(\d{4})[/-](\d{2})[/-](\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : raw;
}

export default function ResultCard({ result }: { result: SearchResult }) {
  const [faviconBroken, setFaviconBroken] = useState(false);
  const [brokenPics, setBrokenPics] = useState<ReadonlySet<string>>(new Set());
  const [linksOpen, setLinksOpen] = useState(false);

  const safeUrl = toHttpUrl(result.url);
  let host = '';
  try {
    host = new URL(result.url).hostname.replace(/^www\./i, '');
  } catch {
    host = '';
  }
  const siteLabel = result.site?.trim() || host || '未知站点';
  const title = result.title.trim() || host || '未命名结果';
  const initial = siteLabel.slice(0, 1).toUpperCase();
  const summary = result.passage || result.content || '';
  const dateText = formatDate(result.date);
  const showAuthority = typeof result.authorityLevel === 'number' && result.authorityLevel >= 4;
  const favicon = result.favicon && !faviconBroken ? toHttpUrl(result.favicon) : null;
  const visiblePics = result.pics
    .filter((pic) => !brokenPics.has(pic.originUrl) && toHttpUrl(pic.originUrl))
    .slice(0, 3);
  const links = result.deeplinks.filter((link) => toHttpUrl(link.url));

  function onPicError(url: string): void {
    setBrokenPics((prev) => new Set(prev).add(url));
  }

  return (
    <article data-testid="result-card" className="border-b border-line py-5 first:pt-1 last:border-b-0">
      {safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-ink transition-colors hover:text-accent"
        >
          {title}
        </a>
      ) : (
        <span className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-ink">{title}</span>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-2">
        {favicon ? (
          <img
            src={favicon}
            alt=""
            width="16"
            height="16"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-4 w-4 rounded-sm"
            onError={() => setFaviconBroken(true)}
          />
        ) : (
          <span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-sm bg-muted text-[10px] font-semibold text-ink-2">
            {initial}
          </span>
        )}
        <span>{siteLabel}</span>
        {dateText && (
          <>
            <span aria-hidden="true">·</span>
            <time>{dateText}</time>
          </>
        )}
        {showAuthority && (
          <span data-testid="authority" className="relative ml-1 inline-flex">
            <GlassBadge className="bg-accent text-white">权威</GlassBadge>
          </span>
        )}
      </div>

      {summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-2">{summary}</p>}

      {visiblePics.length > 0 && (
        <div data-testid="result-pics" className="mt-3 flex gap-2">
          {visiblePics.map((pic) => (
            <a
              key={pic.originUrl}
              href={toHttpUrl(pic.originUrl) ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-28 shrink-0 overflow-hidden rounded-lg bg-muted"
            >
              <img
                src={pic.originUrl}
                alt={pic.caption || title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="aspect-[4/3] w-full object-cover"
                onError={() => onPicError(pic.originUrl)}
              />
            </a>
          ))}
        </div>
      )}

      {links.length > 0 && (
        <div data-testid="deeplinks" className="mt-3">
          <button data-testid="deeplink-toggle"
            type="button"
            aria-expanded={linksOpen}
            onClick={() => setLinksOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
          >
            <svg
              className={`h-4 w-4 transition-transform ${linksOpen ? 'rotate-90' : ''}`}
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path d="m7.5 5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            子页 ({links.length})
          </button>
          {linksOpen && (
            <ul data-testid="deeplink-list" className="mt-2 space-y-1.5 pl-5">
              {links.map((link) => (
                <li key={link.url} className="text-sm">
                  <a href={toHttpUrl(link.url) ?? undefined} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                    {link.title || link.url}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
