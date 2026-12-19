import { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  description?: string
  icon?: ReactNode
}

export default function EmptyState({ title, description, icon }: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 p-6 text-center"
      style={{ height: '100%', width: '100%', animation: 'fade-in 0.3s ease' }}
    >
      {icon && (
        <div style={{ color: '#374151', opacity: 0.6 }}>
          {icon}
        </div>
      )}
      <div>
        <p
          className="text-sm font-medium"
          style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
        >
          {title}
        </p>
        {description && (
          <p
            className="text-xs mt-1"
            style={{ color: '#4b5563' }}
          >
            {description}
          </p>
        )}
      </div>
    </div>
  )
}
