import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/modules/users/api/users.api';
import { Card, Badge, statusTone, Button } from '@/shared/components/ui';

export function UsersPage() {
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: usersApi.list });
  const block = useMutation({
    mutationFn: (id: string) => usersApi.block(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
  const unblock = useMutation({
    mutationFn: (id: string) => usersApi.unblock(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Users</h1>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b">
              <th className="py-2">Name</th><th>Email</th><th>Role</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b last:border-0">
                <td className="py-2">{u.name}</td>
                <td>{u.email}</td>
                <td><Badge tone="blue">{u.role}</Badge></td>
                <td><Badge tone={statusTone(u.status)}>{u.status}</Badge></td>
                <td className="text-right">
                  {u.status === 'BLOCKED' ? (
                    <Button variant="success" onClick={() => unblock.mutate(u.id)}>Unblock</Button>
                  ) : (
                    <Button variant="danger" onClick={() => block.mutate(u.id)}>Block</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
