import { Link } from 'react-router'
import { Card } from './ui'

/** A tappable card that opens another page, e.g. from Settings. */
export function LinkCard({ to, title, description }: { to: string; title: string; description: string }) {
  return (
    <Link to={to} className="block">
      <Card className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-xs text-stone-500">{description}</span>
        </span>
        <span className="text-brand">→</span>
      </Card>
    </Link>
  )
}
