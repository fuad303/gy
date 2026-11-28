import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bookingsApi, Booking } from '@/modules/bookings/api/bookings.api';
import { Card, Badge, statusTone } from '@/shared/components/ui';

export function BookingsPage() {
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const params: Record<string, string> = {};
  if (paymentMethod) params.paymentMethod = paymentMethod;
  if (paymentStatus) params.paymentStatus = paymentStatus;

  const { data: bookings = [] } = useQuery({
    queryKey: ['bookings', paymentMethod, paymentStatus],
    queryFn: () => bookingsApi.list(params),
  });

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Bookings</h1>
      <div className="flex gap-3 mb-4 text-sm">
        <select className="border rounded px-2 py-1" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
          <option value="">All methods</option>
          <option value="ONLINE">Online</option>
          <option value="IN_PERSON">In person</option>
        </select>
        <select className="border rounded px-2 py-1" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500 border-b">
            <th className="py-2">Player</th><th>Club</th><th>Method</th><th>Pay status</th><th>Approval</th><th>Total</th><th>Date</th>
          </tr></thead>
          <tbody>
            {bookings.map((b: Booking) => (
              <tr key={b.id} className="border-b last:border-0">
                <td className="py-2">{b.player?.name ?? '—'}</td>
                <td>{b.slot?.club?.name ?? '—'}</td>
                <td>{b.paymentMethod}</td>
                <td><Badge tone={statusTone(b.paymentStatus)}>{b.paymentStatus}</Badge></td>
                <td><Badge tone={statusTone(b.approvalStatus ?? 'NOT_REQUIRED')}>{b.approvalStatus ?? '—'}</Badge></td>
                <td>{b.totalAfn} AFN</td>
                <td>{new Date(b.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
