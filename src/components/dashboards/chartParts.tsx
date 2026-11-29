import { formatValue, type QueryResult } from '../../lib/dashboards/query'

/** Text equivalent of a chart for screen readers: its data as a visually hidden table. */
export function SrDataTable({ title, result }: { title: string; result: QueryResult }) {
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <tbody>
        {result.rows.map((row) => (
          <tr key={row.key}>
            <th scope="row">{row.label}</th>
            <td>{formatValue(row.value, result.format)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ChartLegend({ items }: { items: { key: string; label: string; color: string; value?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-body">
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 border border-line" style={{ background: item.color }} />
          <span className="truncate">{item.label}</span>
          {item.value !== undefined && <span className="font-medium text-fg">{item.value}</span>}
        </li>
      ))}
    </ul>
  )
}
