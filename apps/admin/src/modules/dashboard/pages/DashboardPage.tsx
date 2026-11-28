import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usersApi } from '@/modules/users/api/users.api';
import { clubsApi } from '@/modules/clubs/api/clubs.api';
import { teamsApi } from '@/modules/teams/api/teams.api';
import { bookingsApi } from '@/modules/bookings/api/bookings.api';
import { Card, Badge, statusTone } from '@/shared/components/ui';

export function DashboardPage() {
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: usersApi.list });
  const { data: requests = [] } = useQuery({
    queryKey: ['reg-requests'],
    queryFn: clubsApi.registrationRequests,
  });
  const { data: clubs = [] } = useQuery({ queryKey: ['clubs-all'], queryFn: clubsApi.allClubs });
  const { data: teams = [] } = useQuery({ queryKey: ['teams'], queryFn: teamsApi.list });
  const { data: bookings = [] } = useQuery({ queryKey: ['bookings'], queryFn: () => bookingsApi.list() });

  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const pendingBookings = bookings.filter((b) => b.approvalStatus === 'PENDING_APPROVAL');

  const stats = [
    { label: 'Users', value: users.length },
    { label: 'Clubs', value: clubs.length },
    { label: 'Pending club requests', value: pendingRequests.length },
    { label: 'Teams', value: teams.length },
    { label: 'Bookings', value: bookings.length },
    { label: 'Pending approvals', value: pendingBookings.length },
  ];

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Overview</h1>
      <div className="grid grid-cols-3 gap-4 mb-6">
        {stats.map((s) => (
          <Card key={s.label}>
            <div className="text-sm text-slate-500">{s.label}</div>
            <div className="text-2xl font-bold">{s.value}</div>
          </Card>
        ))}
      </div>

      <h2 className="font-semibold mb-2">Pending club registration requests</h2>
      <Card className="mb-6">
        {pendingRequests.length === 0 && <p className="text-sm text-slate-500">None</p>}
        <ul className="divide-y">
          {pendingRequests.map((r) => (
            <li key={r.id} className="py-2 flex justify-between text-sm">
              <span>{r.name} — {r.owner?.name ?? r.ownerId}</span>
              <Badge tone="amber">{r.status}</Badge>
            </li>
          ))}
        </ul>
      </Card>

      <h2 className="font-semibold mb-2">Pending booking approvals</h2>
      <Card>
        {pendingBookings.length === 0 && <p className="text-sm text-slate-500">None</p>}
        <ul className="divide-y">
          {pendingBookings.map((b) => (
            <li key={b.id} className="py-2 flex justify-between text-sm">
              <span>{b.player?.name ?? b.playerId} — {b.slot?.club?.name}</span>
              <Badge tone={statusTone(b.approvalStatus ?? '')}>{b.approvalStatus}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
