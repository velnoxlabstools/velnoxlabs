import { Link } from '@/i18n/navigation';
import type { Tool } from '@/types/tools';
import { Badge } from '@/components/ui/Badge';
import { useTranslations } from 'next-intl';

interface ToolCardProps {
  tool: Tool;
}

export function ToolCard({ tool }: ToolCardProps) {
  const tTools = useTranslations('Tools');
  const tToolUI = useTranslations('ToolUI');
  const href = `/tools/${tool.slug}`;

  let name = tool.name;
  let description = tool.description;

  try {
    const kName = `${tool.slug}.name` as Parameters<typeof tTools>[0];
    const kTitle = `${tool.slug}.title` as Parameters<typeof tTools>[0];
    if (tTools.has(kName)) {
      name = tTools(kName);
    } else if (tTools.has(kTitle)) {
      name = tTools(kTitle);
    } else {
      const camelSlug = tool.slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const kUi = `${camelSlug}.title` as Parameters<typeof tToolUI>[0];
      if (tToolUI.has(kUi)) {
        name = tToolUI(kUi);
      }
    }
  } catch {
    // fallback to tool.name
  }

  try {
    const kDesc = `${tool.slug}.description` as Parameters<typeof tTools>[0];
    const kSub = `${tool.slug}.subtitle` as Parameters<typeof tTools>[0];
    if (tTools.has(kDesc)) {
      description = tTools(kDesc);
    } else if (tTools.has(kSub)) {
      description = tTools(kSub);
    } else {
      const camelSlug = tool.slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const kUi = `${camelSlug}.subtitle` as Parameters<typeof tToolUI>[0];
      if (tToolUI.has(kUi)) {
        description = tToolUI(kUi);
      }
    }
  } catch {
    // fallback to tool.description
  }

  return (
    <Link
      prefetch={false}
      href={href}
      className="ui-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-3)',
        padding: 'var(--space-5)',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-xl)',
        textDecoration: 'none',
        color: 'inherit',
        height: '100%',
        minHeight: '9rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 'var(--space-2)',
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: 'var(--font-size-base)',
            fontWeight: 600,
            letterSpacing: '-0.01em',
            color: 'var(--text-main)',
            lineHeight: 1.35,
          }}
        >
          {name}
        </h3>
        {tool.featured ? <Badge variant="brand">Featured</Badge> : null}
        {!tool.featured && tool.isNew ? <Badge variant="success">New</Badge> : null}
      </div>
      <p
        style={{
          margin: 0,
          flex: 1,
          fontSize: 'var(--font-size-sm)',
          lineHeight: 1.55,
          color: 'var(--text-muted)',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {description}
      </p>
      <span
        style={{
          fontSize: 'var(--font-size-xs)',
          fontWeight: 500,
          color: 'var(--color-brand-600)',
          marginTop: 'auto',
        }}
      >
        Open tool →
      </span>
    </Link>
  );
}
