'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/field';
import { useDebounce } from '@/hooks/use-debounce';
import { useApiQuery } from '@/lib/api/hooks';
import type { User } from '@/lib/api/types';

/** Search-and-pick a student by name or email (staff tools). */
export function StudentPicker({ value, onChange }: { value: User | null; onChange: (u: User | null) => void }) {
  const [term, setTerm] = useState('');
  const q = useDebounce(term, 300);
  const results = useApiQuery<User[]>(['student-search'], value || q.length < 2 ? null : '/users', { role: 'STUDENT', search: q, limit: 6 });

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-field bg-water/60 px-3 py-2 text-sm">
        <span className="min-w-0 truncate"><span className="font-medium">{value.firstName} {value.lastName}</span> · {value.email}</span>
        <button type="button" className="shrink-0 font-medium text-shoal-dark underline underline-offset-2" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  }
  return (
    <div>
      <Input placeholder="Search by name or email" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search students" />
      {q.length >= 2 && (
        <ul className="mt-1 divide-y divide-line/70 rounded-field border border-line bg-white text-sm">
          {results.isLoading && <li className="px-3 py-2 text-muted">Searching…</li>}
          {results.data?.data.length === 0 && <li className="px-3 py-2 text-muted">No students found.</li>}
          {results.data?.data.map((u) => (
            <li key={u.id}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-water/50" onClick={() => onChange(u)}>
                <span className="font-medium">{u.firstName} {u.lastName}</span> <span className="text-muted">· {u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
