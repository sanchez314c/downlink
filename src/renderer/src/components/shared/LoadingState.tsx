interface LoadingStateProps {
  message?: string
}

export default function LoadingState({ message = 'Loading...' }: LoadingStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4"
      style={{ height: '100%', width: '100%' }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          border: '2px solid rgba(6, 182, 212, 0.15)',
          borderTopColor: '#06b6d4',
          borderRadius: '50%',
          animation: 'spin-slow 0.8s linear infinite'
        }}
      />
      <span
        className="text-xs uppercase tracking-widest"
        style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
      >
        {message}
      </span>
    </div>
  )
}
