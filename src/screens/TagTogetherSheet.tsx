import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ChipGroup, KindChips, Sheet } from '../components/ui'
import { db } from '../lib/db'
import { applyTags } from '../lib/tagging'
import { useTagOptions } from '../lib/stores'
import { COLOUR_NAMES, OCCASIONS, WARMTH } from '../lib/tags'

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
  const [kind, setKind] = useState('')
  const [style, setStyle] = useState<string[]>([])
  const [warmth, setWarmth] = useState<string[]>([])
  const [occasions, setOccasions] = useState<string[]>([])
  // Colours stay as detected per item unless changed here; then the pick replaces them.
  const [colours, setColours] = useState<string[] | null>(null)
  const detected = useLiveQuery(async () => {
    const items = (await db.items.bulkGet(ids)).filter((i) => i !== undefined)
    const lists = items.map((i) => i.colours.join('|'))
    return lists.length && lists.every((l) => l === lists[0]) ? items[0].colours : []
  }, [ids.join()])
  const shownColours = colours ?? detected ?? []

  const reset = () => {
    setType([])
    setKind('')
    setStyle([])
    setWarmth([])
    setOccasions([])
    setColours(null)
  }
  const close = () => {
    reset()
    onClose()
  }

  const nothing = !colours?.length && !type.length && !style.length && !warmth.length && !occasions.length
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
              await applyTags(ids, { colours: colours ?? undefined, type, subtype: kind, styles: style, warmth, occasions })
              reset()
              onApplied(n)
            }}
          >
            {n === 1 ? 'Apply' : `Apply to ${n}`}
          </button>
        </>
      }
    >
      <p className="hint">Anything you pick here is added to {n === 1 ? 'this item' : 'all of them'}.</p>
      <ChipGroup
        legend="Colours"
        note={colours?.length === 0 ? 'empty keeps detected' : colours ? (n === 1 ? 'replaces detected' : 'replaces detected for all') : detected?.length ? 'detected, tap to fix' : 'detected per item, pick to replace'}
        options={COLOUR_NAMES}
        selected={shownColours}
        ordered
        max={3}
        swatches
        onChange={setColours}
      />
      <ChipGroup legend="Type" note="pick one" options={types} selected={type} single onChange={(v) => {
        setType(v)
        setKind('')
      }} />
      {type[0] && <KindChips type={type[0]} subtype={kind} onChange={setKind} />}
      <ChipGroup legend="Style" options={styles} selected={style} onChange={setStyle} />
      <ChipGroup legend="Warmth" note="when you'd wear it" options={WARMTH} selected={warmth} onChange={setWarmth} />
      <ChipGroup legend="Occasion" note="optional, everyday if empty" options={OCCASIONS} selected={occasions} onChange={setOccasions} />
    </Sheet>
  )
}
