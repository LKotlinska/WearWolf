import { useState } from 'react'
import { ChipGroup, Sheet } from '../components/ui'
import { applyTags } from '../lib/tagging'
import { useTagOptions } from '../lib/stores'
import { OCCASIONS, WARMTH } from '../lib/tags'

export function TagTogetherSheet({
  open,
  ids,
  onClose,
  onApplied,
  onEditOneByOne,
}: {
  open: boolean
  ids: string[]
  onClose: () => void
  onApplied: (count: number) => void
  onEditOneByOne: () => void
}) {
  const types = useTagOptions('Type')
  const styles = useTagOptions('Style')
  const [type, setType] = useState<string[]>([])
  const [style, setStyle] = useState<string[]>([])
  const [warmth, setWarmth] = useState<string[]>([])
  const [occasions, setOccasions] = useState<string[]>([])

  const reset = () => {
    setType([])
    setStyle([])
    setWarmth([])
    setOccasions([])
  }
  const close = () => {
    reset()
    onClose()
  }

  const nothing = !type.length && !style.length && !warmth.length && !occasions.length
  const n = ids.length

  return (
    <Sheet
      open={open}
      title={`Tag ${n} ${n === 1 ? 'item' : 'items'}`}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn" onClick={() => {
            reset()
            onEditOneByOne()
          }}>
            Edit one by one
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={nothing}
            onClick={async () => {
              await applyTags(ids, { type, styles: style, warmth, occasions })
              reset()
              onApplied(n)
            }}
          >
            {n === 1 ? 'Apply' : `Apply to ${n}`}
          </button>
        </>
      }
    >
      <p className="hint">Colours are already detected for each item. Anything you pick here is added to all of them.</p>
      <ChipGroup legend="Type" note="pick one" options={types} selected={type} single onChange={setType} />
      <ChipGroup legend="Style" options={styles} selected={style} onChange={setStyle} />
      <ChipGroup legend="Warmth" note="when you'd wear it" options={WARMTH} selected={warmth} onChange={setWarmth} />
      <ChipGroup legend="Occasion" note="optional, everyday if empty" options={OCCASIONS} selected={occasions} onChange={setOccasions} />
    </Sheet>
  )
}
