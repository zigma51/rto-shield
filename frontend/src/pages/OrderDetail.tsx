// OWNER: B
import { useParams } from 'react-router-dom'

export function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">Order {id}</h1>
      <p className="text-slate-600">Coming in C2.</p>
    </div>
  )
}
