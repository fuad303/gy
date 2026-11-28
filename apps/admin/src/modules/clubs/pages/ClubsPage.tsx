import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clubsApi, Club, RegistrationRequest } from '@/modules/clubs/api/clubs.api';
import { Card, Badge, statusTone, Button } from '@/shared/components/ui';

export function ClubsPage() {
  const qc = useQueryClient();
  const { data: requests = [] } = useQuery({ queryKey: ['reg-requests'], queryFn: clubsApi.registrationRequests });
  const { data: clubs = [] } = useQuery({ queryKey: ['clubs-all'], queryFn: clubsApi.allClubs });
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [cutClub, setCutClub] = useState<Club | null>(null);
  const [cutType, setCutType] = useState<'PERCENTAGE' | 'FLAT'>('PERCENTAGE');
  const [cutValue, setCutValue] = useState('');
  const [cutActive, setCutActive] = useState(true);
  const [approvalMode, setApprovalMode] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [arClub, setArClub] = useState<Club | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['reg-requests'] });
    qc.invalidateQueries({ queryKey: ['clubs-all'] });
    qc.invalidateQueries({ queryKey: ['ar'] });
  };
  const approveReq = useMutation({ mutationFn: (id: string) => clubsApi.approveRequest(id, {}), onSuccess: refresh });
  const rejectReq = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => clubsApi.rejectRequest(id, reason),
    onSuccess: () => { setRejectId(null); setReason(''); refresh(); },
  });
  const approveClub = useMutation({ mutationFn: (id: string) => clubsApi.approve(id), onSuccess: refresh });
  const blockClub = useMutation({ mutationFn: (id: string) => clubsApi.block(id), onSuccess: refresh });
  const unblockClub = useMutation({ mutationFn: (id: string) => clubsApi.unblock(id), onSuccess: refresh });
  const saveCut = useMutation({
    mutationFn: () => clubsApi.updateCut(cutClub!.id, { cutType, cutValue: Number(cutValue), cutActive, bookingApprovalMode: approvalMode }),
    onSuccess: () => { setCutClub(null); refresh(); },
  });
  const arBalance = useQuery({
    queryKey: ['ar', arClub?.id],
    queryFn: () => clubsApi.arBalance(arClub!.id),
    enabled: !!arClub,
  });
  const recordPayment = useMutation({
    mutationFn: () => clubsApi.recordArPayment(arClub!.id, { amountAfn: Number(paymentAmount) }),
    onSuccess: () => { setPaymentAmount(''); arBalance.refetch(); },
  });

  const pending = requests.filter((r: RegistrationRequest) => r.status === 'PENDING');

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Clubs</h1>

      <section>
        <h2 className="font-semibold mb-2">Registration requests ({pending.length} pending)</h2>
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Club</th><th>Owner</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="py-2">{r.name} <span className="text-slate-400">#{r.clubNumber}</span></td>
                  <td>{r.owner?.name ?? r.ownerId}</td>
                  <td><Badge tone={statusTone(r.status)}>{r.status}</Badge></td>
                  <td className="text-right space-x-2">
                    {r.status === 'PENDING' && (
                      <>
                        <Button onClick={() => approveReq.mutate(r.id)}>Approve</Button>
                        <Button variant="danger" onClick={() => setRejectId(r.id)}>Reject</Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        {rejectId && (
          <Card className="mt-3 flex gap-2 items-center">
            <input className="border rounded px-2 py-1 text-sm flex-1" placeholder="Rejection reason"
              value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button variant="danger" onClick={() => rejectReq.mutate({ id: rejectId, reason })}>Confirm reject</Button>
            <Button variant="secondary" onClick={() => setRejectId(null)}>Cancel</Button>
          </Card>
        )}
      </section>

      <section>
        <h2 className="font-semibold mb-2">All clubs</h2>
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Club</th><th>Owner</th><th>Status</th><th>Cut</th><th>Approval</th><th></th></tr></thead>
            <tbody>
              {clubs.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="py-2">{c.name}</td>
                  <td>{c.owner?.name ?? c.ownerId}</td>
                  <td><Badge tone={statusTone(c.status)}>{c.status}</Badge></td>
                  <td>{c.cutActive ? `${c.cutValue} ${c.cutType === 'PERCENTAGE' ? '%' : 'AFN'}` : 'off'}</td>
                  <td>{c.bookingApprovalMode}</td>
                  <td className="text-right space-x-1 whitespace-nowrap">
                    <Button variant="secondary" onClick={() => { setCutClub(c); setCutType(c.cutType); setCutValue(c.cutValue); setCutActive(c.cutActive); setApprovalMode(c.bookingApprovalMode); }}>Cut</Button>
                    <Button variant="secondary" onClick={() => setArClub(c)}>AR</Button>
                    {c.status !== 'APPROVED' && <Button onClick={() => approveClub.mutate(c.id)}>Approve</Button>}
                    {c.status === 'BLOCKED'
                      ? <Button variant="success" onClick={() => unblockClub.mutate(c.id)}>Unblock</Button>
                      : <Button variant="danger" onClick={() => blockClub.mutate(c.id)}>Block</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      {cutClub && (
        <Card>
          <h3 className="font-semibold mb-2">Edit cut — {cutClub.name}</h3>
          <div className="flex flex-wrap gap-3 items-center text-sm">
            <select className="border rounded px-2 py-1" value={cutType} onChange={(e) => setCutType(e.target.value as 'PERCENTAGE' | 'FLAT')}>
              <option value="PERCENTAGE">Percentage</option><option value="FLAT">Flat AFN</option>
            </select>
            <input className="border rounded px-2 py-1 w-28" type="number" value={cutValue} onChange={(e) => setCutValue(e.target.value)} placeholder="Value" />
            <label className="flex items-center gap-1"><input type="checkbox" checked={cutActive} onChange={(e) => setCutActive(e.target.checked)} /> Active</label>
            <select className="border rounded px-2 py-1" value={approvalMode} onChange={(e) => setApprovalMode(e.target.value as 'AUTO' | 'MANUAL')}>
              <option value="AUTO">Auto-approve</option><option value="MANUAL">Manual approval</option>
            </select>
            <Button onClick={() => saveCut.mutate()}>Save</Button>
            <Button variant="secondary" onClick={() => setCutClub(null)}>Cancel</Button>
          </div>
        </Card>
      )}

      {arClub && (
        <Card>
          <h3 className="font-semibold mb-2">AR ledger — {arClub.name}</h3>
          {arBalance.data && (
            <p className="text-sm mb-3">
              Owed: <b>{arBalance.data.totalOwedAfn}</b> AFN · Paid: <b>{arBalance.data.totalPaidAfn}</b> ·
              Remaining: <b>{arBalance.data.remainingAfn}</b> AFN
            </p>
          )}
          <div className="flex gap-2 items-center text-sm">
            <input className="border rounded px-2 py-1 w-32" type="number" value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)} placeholder="Amount AFN" />
            <Button onClick={() => recordPayment.mutate()}>Record payment</Button>
            <Button variant="secondary" onClick={() => setArClub(null)}>Close</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
