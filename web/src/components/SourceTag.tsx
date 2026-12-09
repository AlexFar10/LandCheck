import { Badge } from '@/components/ui/badge'
import { sourceKind } from '@/legendStyle'

/** "Sample", "CEMS reference", "ANAR reference" or "Land Check analysis", from the API's method version. */
export function SourceTag({ item }: { item: { method_version: string; sample: boolean } }) {
  switch (sourceKind(item)) {
    case 'sample':
      return <Badge variant="sample">Sample</Badge>
    case 'cems':
      return <Badge variant="tag">CEMS reference</Badge>
    case 'anar':
      return <Badge variant="tag">ANAR reference</Badge>
    case 'analysis':
      return <Badge variant="analysis">Land Check analysis</Badge>
  }
}
