'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Dices, Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { SearchBox } from '@/components/app/filters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, Pagination, type Column } from '@/components/ui/data-table';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/feedback';
import { Field, Input, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api/client';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { RoleRecord, User } from '@/lib/api/types';
import { formatDate, titleCase } from '@/lib/format';
import { newPasswordField } from '@/lib/schemas';

export default function AdminUsers() {
  const { user: me } = useSession();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [disabling, setDisabling] = useState<User | null>(null);

  const roles = useApiQuery<RoleRecord[]>(['roles'], '/users/roles', undefined, { staleTime: 300_000 });
  const q = useApiQuery<User[]>(['admin-users'], '/users', { search, role, page, limit: 15 });
  const onSearch = useCallback((v: string) => { setSearch(v); setPage(1); }, []);

  const disable = useApiMutation((u: User) => api.delete(`/users/${u.id}`), {
    success: 'Account deactivated', invalidate: [['admin-users']], onSuccess: () => setDisabling(null),
  });

  const columns: Column<User>[] = [
    { key: 'name', header: 'Name', cell: (u) => <span className="font-medium">{u.firstName} {u.lastName}<span className="block text-xs font-normal text-muted">{u.email}</span></span> },
    { key: 'role', header: 'Role', cell: (u) => <Badge tone={u.role.name === 'STUDENT' ? 'neutral' : 'info'}>{titleCase(u.role.name)}</Badge> },
    { key: 'verified', header: 'Email', cell: (u) => u.emailVerifiedAt ? <span className="text-ok">Verified</span> : <span className="text-warn">Unverified</span> },
    { key: 'joined', header: 'Joined', cell: (u) => <span className="tnum text-muted">{formatDate(u.createdAt)}</span> },
    { key: 'actions', header: '', className: 'text-right', cell: (u) => (
      <span className="flex justify-end gap-2">
        <Button aria-label={`Edit ${u.firstName} ${u.lastName}`} size="sm" variant="secondary" onClick={() => setEditing(u)}>Edit</Button>
        {String(u.id) !== String(me?.id) && <Button aria-label={`Deactivate ${u.firstName} ${u.lastName}`} size="sm" variant="ghost" onClick={() => setDisabling(u)}>Deactivate</Button>}
      </span>
    ) },
  ];

  return (
    <>
      <PageHeader title="People" description="Students and staff. Only a super admin can grant admin roles."
        actions={<Button onClick={() => setCreateOpen(true)}><Plus className="size-4" /> Add person</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <SearchBox onSearch={onSearch} placeholder="Search by name or email" label="Search people" />
        <div>
          <label htmlFor="role" className="sr-only">Role</label>
          <Select id="role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            {roles.data?.data.map((r) => <option key={r.id} value={r.name}>{titleCase(r.name)}</option>)}
          </Select>
        </div>
      </div>
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <DataTable label="People" columns={columns} rows={q.data?.data} loading={q.isLoading} rowKey={(u) => u.id} empty={{ title: 'No one matches' }} />
          <Pagination meta={q.data?.meta} onPage={setPage} />
        </>
      )}
      <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} roles={roles.data?.data ?? []} />
      <EditDialog user={editing} onClose={() => setEditing(null)} roles={roles.data?.data ?? []} canChangeRole={me?.role.name === 'SUPER_ADMIN'} />
      <ConfirmDialog open={!!disabling} onClose={() => setDisabling(null)} danger loading={disable.isPending} confirmLabel="Deactivate"
        onConfirm={() => disabling && disable.mutate(disabling)} title={`Deactivate ${disabling?.firstName ?? ''}?`}
        description="They will be signed out and unable to sign in. Their records are kept." />
    </>
  );
}

const createSchema = z.object({
  firstName: z.string().trim().min(2, 'At least 2 characters'),
  lastName: z.string().trim().min(2, 'At least 2 characters'),
  email: z.string().trim().email('Enter a valid email'),
  password: newPasswordField,
  roleId: z.string().min(1, 'Choose a role'),
});

function randomPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint32Array(14));
  return `${Array.from(bytes, (b) => chars[b % chars.length]).join('')}a1B`;
}

function CreateDialog({ open, onClose, roles }: { open: boolean; onClose: () => void; roles: RoleRecord[] }) {
  const form = useForm<z.input<typeof createSchema>>({ resolver: zodResolver(createSchema) });
  const create = useApiMutation(
    (v: z.input<typeof createSchema>) => api.post('/users', { ...v, roleId: Number(v.roleId) }),
    { success: 'Account created and verified', invalidate: [['admin-users']], onSuccess: () => { form.reset(); onClose(); } },
  );
  const e = form.formState.errors;
  return (
    <Dialog open={open} onClose={onClose} title="Add a person" description="They can sign in right away. Share the password securely and ask them to change it.">
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => create.mutate(v))}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" error={e.firstName?.message}>{(f) => <Input {...f} {...form.register('firstName')} />}</Field>
          <Field label="Last name" error={e.lastName?.message}>{(f) => <Input {...f} {...form.register('lastName')} />}</Field>
        </div>
        <Field label="Email" error={e.email?.message}>{(f) => <Input type="email" {...f} {...form.register('email')} />}</Field>
        <Field label="Role" error={e.roleId?.message}>
          {(f) => (
            <Select {...f} {...form.register('roleId')}>
              <option value="">Choose a role</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{titleCase(r.name)}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Temporary password" error={e.password?.message}>
          {(f) => (
            <div className="flex gap-2">
              <Input {...f} {...form.register('password')} />
              <Button type="button" variant="secondary" onClick={() => form.setValue('password', randomPassword(), { shouldValidate: true })}><Dices className="size-4" /> Generate</Button>
            </div>
          )}
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Create account</Button>
        </div>
      </form>
    </Dialog>
  );
}

const editSchema = z.object({ firstName: z.string().trim().min(2), lastName: z.string().trim().min(2), roleId: z.string() });

function EditDialog({ user, onClose, roles, canChangeRole }: { user: User | null; onClose: () => void; roles: RoleRecord[]; canChangeRole: boolean }) {
  const form = useForm<z.input<typeof editSchema>>({ resolver: zodResolver(editSchema), values: user ? { firstName: user.firstName, lastName: user.lastName, roleId: String(user.role.id) } : undefined });
  const save = useApiMutation(
    (v: z.input<typeof editSchema>) => api.put(`/users/${user!.id}`, { firstName: v.firstName, lastName: v.lastName, ...(canChangeRole && v.roleId !== String(user!.role.id) ? { roleId: Number(v.roleId) } : {}) }),
    { success: 'Saved', invalidate: [['admin-users']], onSuccess: onClose },
  );
  return (
    <Dialog open={!!user} onClose={onClose} title="Edit person" description={user?.email}>
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">{(f) => <Input {...f} {...form.register('firstName')} />}</Field>
          <Field label="Last name">{(f) => <Input {...f} {...form.register('lastName')} />}</Field>
        </div>
        <Field label="Role" hint={canChangeRole ? undefined : 'Only a super admin can change roles.'}>
          {(f) => <Select {...f} disabled={!canChangeRole} {...form.register('roleId')}>{roles.map((r) => <option key={r.id} value={r.id}>{titleCase(r.name)}</option>)}</Select>}
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </form>
    </Dialog>
  );
}
