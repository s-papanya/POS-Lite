import { Card } from '../../components/ui'
import type { DaySummary } from './daySummary'

/** "สรุปประจำวัน": the day's result in one sentence plus a few comparisons. */
export function DaySummaryCard({ summary }: { summary: DaySummary }) {
  return (
    <Card className="space-y-2">
      <h2 className="text-sm font-medium text-stone-500">สรุปประจำวัน</h2>
      <p className={`text-lg font-semibold leading-snug ${summary.hasEntries ? '' : 'text-stone-600'}`}>{summary.headline}</p>
      {summary.lines.length > 0 && (
        <ul className="space-y-1 text-sm text-stone-600">
          {summary.lines.map((line) => (
            <li key={line} className="flex gap-2">
              <span aria-hidden className="text-stone-400">•</span>
              {line}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
