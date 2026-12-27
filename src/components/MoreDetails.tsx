import { useTagOptions } from '../lib/stores'
import { FINISHES, OCCASIONS, PATTERNS } from '../lib/tags'
import { Icon } from './Icon'
import { ChipGroup, Switch } from './ui'

/** The optional tags behind "More details". null: not set here, so each item keeps its own. */
export interface DetailValues {
  occasions: string[]
  fabrics: string[]
  pattern: string | null
  finishes: string[]
  uncomfortable: boolean | null
  rainFriendly: boolean | null
}

/** The same panel in Add items and Edit item, so no tag can only be set in one of them. */
export function MoreDetails({
  values,
  bulk,
  onChange,
}: {
  values: DetailValues
  /** Tagging several items at once: lists are added to, pattern and switches replace only when set. */
  bulk?: boolean
  onChange: (patch: Partial<DetailValues>) => void
}) {
  const fabrics = useTagOptions('Fabric')
  return (
    <details className="more card">
      <summary>
        More details
        <span className="spacer" />
        <Icon name="chevronDown" size={20} />
      </summary>
      <div className="details-body">
        <ChipGroup legend="Occasion" note="everyday if empty" options={OCCASIONS} selected={values.occasions} onChange={(v) => onChange({ occasions: v })} />
        <ChipGroup legend="Fabric" options={fabrics} selected={values.fabrics} onChange={(v) => onChange({ fabrics: v })} />
        <ChipGroup
          legend="Pattern"
          note={bulk && !values.pattern ? 'each keeps its own' : undefined}
          options={PATTERNS}
          selected={values.pattern ? [values.pattern] : []}
          single
          onChange={(v) => onChange({ pattern: v[0] ?? null })}
        />
        <ChipGroup legend="Finish" options={FINISHES} selected={values.finishes} onChange={(v) => onChange({ finishes: v })} />
        <div>
          <Switch
            label="Uncomfortable"
            hint="Skipped when you ask for comfy outfits"
            checked={!!values.uncomfortable}
            onChange={(v) => onChange({ uncomfortable: v })}
          />
          <Switch
            label="Rain-friendly"
            hint="Mainly for shoes and outerwear"
            checked={!!values.rainFriendly}
            onChange={(v) => onChange({ rainFriendly: v })}
          />
        </div>
      </div>
    </details>
  )
}
