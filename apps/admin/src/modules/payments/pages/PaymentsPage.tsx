import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clubsApi } from '@/modules/clubs/api/clubs.api';
import { bookingsApi } from '@/modules/bookings/api/bookings.api';
import { Card, Badge, statusTone, Button } from '@/shared/components/ui';

export function PaymentsPage() {
  const qc = useQueryClient();
  const { data: clubs = [] } = useQuery({ queryKey: ['clubs-all'], queryFn: clubsApi.allClubs });
  const { data: bookings = [] } = useQuery({ queryKey: ['bookings'], queryFn: () => bookingsApi.list() });
  const [selectedClub, setSelectedClub] = useState('');
  const [amount, setAmount] = useState('');

  const club = clubs.find((c) => c.id === selectedClub);
  const ar = useQuery({
    queryKey: ['ar', selectedClub],
    queryFn: () => clubsApi.arBalance(selectedClub),
    enabled: !!selectedClub,
  });
  const record = useMutation({
    mutationFn: () => clubsApi.recordArPayment(selectedClub, { amountAfn: Number(amount) }),
    onSuccess: () => { setAmount(''); ar.refetch(); qc.invalidateQueries({ queryKey: ['clubs-all'] }); },
  });

  const online = bookings.filter((b) => b.paymentMethod === 'ONLINE');
  const inPerson = bookings.filter((b) => b.paymentMethod === 'IN_PERSON');
  const paidTotal = bookings
    .filter((b) => b.paymentStatus === 'PAID')
    .reduce((sum, b) => sum + Number(b.totalAfn), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Payments & AR</h1>

      <div className="grid grid-cols-3 gap-4">
        <Card><div className="text-sm text-slate-500">Total bookings</div><div className="text-2xl font-bold">{bookings.length}</div></Card>
        <Card><div className="text-sm text-slate-500">Online / In-person</div><div className="text-2xl font-bold">{online.length} / {inPerson.length}</div></Card>
        <Card><div className="text-sm text-slate-500">Paid volume</div><div className="text-2xl font-bold">{paidTotal.toLocaleString()} AFN</div></Card>
      </div>

      <section>
        <h2 className="font-semibold mb-2">Record AR payment</h2>
        <Card className="flex flex-wrap gap-3 items-center text-sm">
          <select className="border rounded px-2 py-1" value={selectedClub} onChange={(e) => setSelectedClub(e.target.value)}>
            <option value="">Select club…</option>
            {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input className="border rounded px-2 py-1 w-32" type="number" value={amount}
            onChange={(e) => setAmount(e.target.value)} placeholder="Amount AFN" />
          <Button disabled={!selectedClub || !amount} onClick={() => record.mutate()}>Record</Button>
          {ar.data && club && (
            <span className="text-slate-600">
              {club.name}: owed {ar.data.totalOwedAfn}, paid {ar.data.totalPaidAfn}, remaining <b>{ar.data.remainingAfn}</b> AFN
            </span>
          )}
        </Card>
      </section>

      <section>
        <h2 className="font-semibold mb-2">Recent payments</h2>
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Player</th><th>Club</th><th>Method</th><th>Status</th><th>Total</th></tr></thead>
            <tbody>
              {bookings.slice(0, 50).map((b) => (
                <tr key={b.id} className="border-b last:border-0">
                  <td className="py-2">{b.player?.name ?? '—'}</td>
                  <td>{b.slot?.club?.name ?? '—'}</td>
                  <td>{b.paymentMethod}</td>
                  <td><Badge tone={statusTone(b.paymentStatus)}>{b.paymentStatus}</Badge></td>
                  <td>{b.totalAfn} AFN</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>
    </div>
  );
}
