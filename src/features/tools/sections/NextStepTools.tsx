'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ArrowRight } from 'lucide-react';
import { TOOL_NEXT_STEPS } from '@/features/tools/data/toolClusters';

interface NextStepToolsProps {
  currentSlug: string;
}

function cleanDisplayTitle(raw: string): string {
  return raw.split(/\s+[–—-]\s+|\s*[（(]/)[0].trim();
}

export function NextStepTools({ currentSlug }: NextStepToolsProps) {
  const slugs = TOOL_NEXT_STEPS[currentSlug];
  const tCommon = useTranslations('ToolCommon');
  const tTools = useTranslations('Tools');

  if (!slugs || slugs.length === 0) return null;

  return (
    <section
      aria-labelledby={`next-step-heading-${currentSlug}`}
      style={{
        marginTop: '28px',
        padding: '20px',
        borderRadius: '16px',
        border: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      <div style={{ marginBottom: '14px' }}>
        <h2
          id={`next-step-heading-${currentSlug}`}
          style={{
            margin: 0,
            fontSize: '1.1rem',
            fontWeight: 700,
            color: 'var(--text-main)',
          }}
        >
          {tCommon('nextStepHeading')}
        </h2>
        <p
          style={{
            margin: '4px 0 0',
            fontSize: '0.84rem',
            color: 'var(--text-muted)',
          }}
        >
          {tCommon('nextStepSubtitle')}
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '10px',
        }}
      >
        {slugs.map((slug) => {
          const nameKey = `${slug}.name` as Parameters<typeof tTools>[0];
          const descKey = `${slug}.description` as Parameters<typeof tTools>[0];
          const rawName = tTools.has(nameKey) ? tTools(nameKey) : slug;
          const desc = tTools.has(descKey) ? tTools(descKey) : '';

          return (
            <Link
              key={slug}
              href={`/tools/${slug}`}
              prefetch={false}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '14px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                textDecoration: 'none',
                color: 'var(--text-main)',
                transition: 'border-color 0.15s ease',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    lineHeight: 1.35,
                  }}
                >
                  {cleanDisplayTitle(rawName)}
                </div>
                {desc && (
                  <p
                    style={{
                      margin: '5px 0 0',
                      fontSize: '0.78rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {desc}
                  </p>
                )}
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#10b981',
                }}
              >
                {tCommon('nextStepOpen')}
                <ArrowRight size={13} aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
