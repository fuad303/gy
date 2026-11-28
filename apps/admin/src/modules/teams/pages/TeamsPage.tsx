import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { teamsApi } from '@/modules/teams/api/teams.api';
import { Card, Badge, Button } from '@/shared/components/ui';

interface Team {
  id: string;
  name: string;
  status: string;
  availability: string;
  createdBy?: { name: string };
}

export function TeamsPage() {
  const qc = useQueryClient();
  const { data: teams = [] } = useQuery({ queryKey: ['teams'], queryFn: () => teamsApi.list() as Promise<Team[]> });
  const refresh = () => qc.invalidateQueries({ queryKey: ['teams'] });
  const block = useMutation({ mutationFn: (id: string) => teamsApi.block(id), onSuccess: refresh });
  const unblock = useMutation({ mutationFn: (id: string) => teamsApi.unblock(id), onSuccess: refresh });

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Teams</h1>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500 border-b"><th className="py-2">Team</th><th>Creator</th><th>Status</th><th>Availability</th><th></th></tr></thead>
          <tbody>
            {teams.map((t) => (
              <tr key={t.id} className="border-b last:border-0">
                <td className="py-2">{t.name}</td>
                <td>{t.createdBy?.name ?? '—'}</td>
                <td><Badge tone={t.status === 'BLOCKED' ? 'red' : 'green'}>{t.status}</Badge></td>
                <td>{t.availability}</td>
                <td className="text-right">
                  {t.status === 'BLOCKED'
                    ? <Button variant="success" onClick={() => unblock.mutate(t.id)}>Unblock</Button>
                    : <Button variant="danger" onClick={() => block.mutate(t.id)}>Block</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
