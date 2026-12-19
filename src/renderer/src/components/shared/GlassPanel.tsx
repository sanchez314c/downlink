import { ReactNode, useRef, useEffect, CSSProperties } from 'react'

interface GlassPanelProps {
  title?: string
  collapsible?: boolean
  collapsed?: boolean
  onToggle?: () => void
  className?: string
  style?: CSSProperties
  headerRight?: ReactNode
  children: ReactNode
}

export default function GlassPanel({
  title,
  collapsible = false,
  collapsed = false,
  onToggle,
  className = '',
  style,
  headerRight,
  children
}: GlassPanelProps) {
  const contentRef = useRef<HTMLDivElement>(null)

  // For smooth height transition — measure content height
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.style.height = collapsed ? '0px' : ''
    }
  }, [collapsed])

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-lg glass ${className}`}
      style={{
        background: 'rgba(17, 24, 39, 0.7)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: '1px solid rgba(55, 65, 81, 0.5)',
        ...style
      }}
    >
      {(title || collapsible) && (
        <div
          className="flex items-center justify-between px-3 py-2 border-b"
          style={{ borderColor: 'rgba(55, 65, 81, 0.5)', flexShrink: 0 }}
        >
          {title && (
            <span
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}
            >
              {title}
            </span>
          )}
          <div className="flex items-center gap-2 ml-auto">
            {headerRight}
            {collapsible && onToggle && (
              <button
                onClick={onToggle}
                className="flex items-center justify-center w-5 h-5 rounded transition-colors hover:bg-gray-700/60 no-drag-region"
                style={{ color: '#6b7280' }}
                aria-label={collapsed ? 'Expand panel' : 'Collapse panel'}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="currentColor"
                  style={{
                    transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease'
                  }}
                >
                  <path d="M6 8L1 3h10L6 8z" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      <div
        ref={contentRef}
        style={{
          flex: 1,
          overflow: 'hidden',
          transition: 'height 0.2s ease',
          ...(collapsed ? { height: 0 } : {})
        }}
      >
        {children}
      </div>
    </div>
  )
}
