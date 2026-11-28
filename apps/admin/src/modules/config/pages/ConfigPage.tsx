import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { configApi, PlatformConfig } from '@/modules/config/api/config.api';
import { Card, Badge, Button } from '@/shared/components/ui';
import { useState } from 'react';

export function ConfigPage() {
  const qc = useQueryClient();
  const { data: configs = [] } = useQuery({ queryKey: ['platform-config'], queryFn: configApi.list });
  const [edits, setEdits] = useState<Record<string, string>>({});

  const update = useMutation({
    mutationFn: ({ key, data }: { key: string; data: { value?: string; isActive?: boolean } }) =>
      configApi.update(key, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform-config'] }),
  });

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Platform configuration</h1>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500 border-b">
            <th className="py-2">Key</th><th>Value</th><th>Active</th><th></th>
          </tr></thead>
          <tbody>
            {configs.map((c: PlatformConfig) => (
              <tr key={c.key} className="border-b last:border-0">
                <td className="py-2 font-mono text-xs">{c.key}</td>
                <td>
                  <input
                    className="border rounded px-2 py-1 w-40 text-xs"
                    value={edits[c.key] ?? c.value}
                    onChange={(e) => setEdits((p) => ({ ...p, [c.key]: e.target.value }))}
                  />
                </td>
                <td><Badge tone={c.isActive ? 'green' : 'gray'}>{c.isActive ? 'on' : 'off'}</Badge></td>
                <td className="text-right space-x-2">
                  <Button variant="secondary" onClick={() => update.mutate({ key: c.key, data: { value: edits[c.key] ?? c.value } })}>Save</Button>
                  <Button variant={c.isActive ? 'danger' : 'success'}
                    onClick={() => update.mutate({ key: c.key, data: { isActive: !c.isActive } })}>
                    {c.isActive ? 'Disable' : 'Enable'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
