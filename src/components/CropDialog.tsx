import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { dragCrop, FULL_CROP, type CropHandle as Handle, type CropRect } from '../lib/images'
import { Icon } from './Icon'

const HANDLES: { handle: Exclude<Handle, 'move'>; label: string }[] = [
  { handle: 'nw', label: 'Top left corner' },
  { handle: 'n', label: 'Top edge' },
  { handle: 'ne', label: 'Top right corner' },
  { handle: 'e', label: 'Right edge' },
  { handle: 'se', label: 'Bottom right corner' },
  { handle: 's', label: 'Bottom edge' },
  { handle: 'sw', label: 'Bottom left corner' },
  { handle: 'w', label: 'Left edge' },
]

/** Full-screen crop: drag the corners, edges or the whole box. Arrow keys move a focused handle. */
export function CropDialog({
  src,
  initial,
  onCancel,
  onDone,
}: {
  src: string
  initial: CropRect | undefined
  onCancel: () => void
  onDone: (crop: CropRect) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<CropRect>(initial ?? FULL_CROP)
  const drag = useRef<{ handle: Handle; x: number; y: number; start: CropRect; id: number } | null>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const size = () => frame.current?.getBoundingClientRect() ?? { width: 1, height: 1 }

  const down = (handle: Handle) => (e: PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    drag.current = { handle, x: e.clientX, y: e.clientY, start: rect, id: e.pointerId }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const { width, height } = size()
    setRect(dragCrop(d.start, d.handle, (e.clientX - d.x) / width, (e.clientY - d.y) / height))
  }
  const up = (e: PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }
  const key = (handle: Handle) => (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02
    const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const d = delta[e.key]
    if (!d) return
    e.preventDefault()
    setRect((r) => dragCrop(r, handle, d[0], d[1]))
  }

  const pct = (v: number) => `${v * 100}%`
  return (
    <dialog ref={ref} className="crop-dialog" aria-label="Crop photo" onClose={onCancel}>
      <div className="crop-head">
        <button type="button" className="icon-btn" aria-label="Cancel" onClick={onCancel}>
          <Icon name="close" />
        </button>
        <h2>Crop photo</h2>
        <button type="button" className="btn small" onClick={() => setRect(FULL_CROP)}>
          Reset
        </button>
      </div>
      <div className="crop-stage">
        <div className="crop-frame" ref={frame} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <img src={src} alt="" draggable={false} />
          <div
            className="crop-box"
            style={{ left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h) }}
            onPointerDown={down('move')}
            onKeyDown={key('move')}
            tabIndex={0}
            role="group"
            aria-label="Crop area. Drag to move, or use the arrow keys."
          >
            {HANDLES.map(({ handle, label }) => (
              <button
                key={handle}
                type="button"
                className={`crop-handle ${handle}`}
                aria-label={label}
                onPointerDown={down(handle)}
                onKeyDown={key(handle)}
              />
            ))}
          </div>
        </div>
      </div>
      <p className="hint crop-hint">Drag the corners to frame just the item. Colours are detected again from the cropped part.</p>
      <div className="crop-foot">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn primary" onClick={() => onDone(rect)}>
          Done
        </button>
      </div>
    </dialog>
  )
}
