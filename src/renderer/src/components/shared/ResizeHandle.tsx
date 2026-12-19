import { useRef, useCallback } from 'react'

interface ResizeHandleProps {
  direction: 'horizontal' | 'vertical'
  onResize: (delta: number) => void
  className?: string
}

export default function ResizeHandle({ direction, onResize, className = '' }: ResizeHandleProps) {
  const isActive = useRef(false)
  const lastPos = useRef(0)
  const handleRef = useRef<HTMLDivElement>(null)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      isActive.current = true
      lastPos.current = direction === 'horizontal' ? e.clientX : e.clientY

      const el = handleRef.current
      if (el) el.setAttribute('data-active', 'true')

      const onMouseMove = (ev: MouseEvent) => {
        if (!isActive.current) return
        const current = direction === 'horizontal' ? ev.clientX : ev.clientY
        const delta = current - lastPos.current
        lastPos.current = current
        onResize(delta)
      }

      const onMouseUp = () => {
        isActive.current = false
        const el = handleRef.current
        if (el) el.removeAttribute('data-active')
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', onMouseUp)
      }

      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', onMouseUp)
    },
    [direction, onResize]
  )

  const isHorizontal = direction === 'horizontal'

  return (
    <div
      ref={handleRef}
      onMouseDown={handleMouseDown}
      className={`group flex-shrink-0 no-drag-region ${className}`}
      style={{
        width: isHorizontal ? 4 : '100%',
        height: isHorizontal ? '100%' : 4,
        cursor: isHorizontal ? 'col-resize' : 'row-resize',
        background: 'transparent',
        position: 'relative',
        zIndex: 10,
        flexShrink: 0
      }}
    >
      {/* Visual accent line — visible on hover/active */}
      <div
        style={{
          position: 'absolute',
          top: isHorizontal ? 0 : '50%',
          left: isHorizontal ? '50%' : 0,
          transform: isHorizontal ? 'translateX(-50%)' : 'translateY(-50%)',
          width: isHorizontal ? 2 : '100%',
          height: isHorizontal ? '100%' : 2,
          background: 'rgba(6, 182, 212, 0)',
          transition: 'background 0.15s ease',
          pointerEvents: 'none'
        }}
        className="group-hover:bg-cyan-500/40 [div[data-active]>&]:bg-cyan-500/70"
      />
    </div>
  )
}
