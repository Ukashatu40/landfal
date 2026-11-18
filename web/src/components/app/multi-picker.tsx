'use client';

import { X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/field';

interface Option {
  id: number | string;
  name: string;
}

/** Searchable multi-select with removable chips; fine for long lists such as countries. */
export function MultiPicker({
  options,
  value,
  onChange,
  placeholder = 'Search to add',
  label,
}: {
  options: Option[];
  value: (number | string)[];
  onChange: (ids: (number | string)[]) => void;
  placeholder?: string;
  label: string;
}) {
  const [term, setTerm] = useState('');
  const picked = useMemo(() => new Set(value.map(String)), [value]);
  const chosen = useMemo(() => options.filter((o) => picked.has(String(o.id))), [options, picked]);
  const matches = useMemo(
    () => (term.length < 1 ? [] : options.filter((o) => !picked.has(String(o.id)) && o.name.toLowerCase().includes(term.toLowerCase())).slice(0, 6)),
    [options, picked, term],
  );

  return (
    <div>
      {chosen.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label={`Selected: ${label}`}>
          {chosen.map((o) => (
            <li key={o.id} className="inline-flex items-center gap-1 rounded-full bg-water px-2.5 py-1 text-sm">
              {o.name}
              <button type="button" aria-label={`Remove ${o.name}`} className="rounded-full p-0.5 hover:bg-water-2" onClick={() => onChange(value.filter((v) => String(v) !== String(o.id)))}>
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input aria-label={`Add ${label}`} placeholder={placeholder} value={term} onChange={(e) => setTerm(e.target.value)} />
      {matches.length > 0 && (
        <ul className="mt-1 divide-y divide-line/70 rounded-field border border-line bg-white text-sm">
          {matches.map((o) => (
            <li key={o.id}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-water/50" onClick={() => { onChange([...value, o.id]); setTerm(''); }}>
                {o.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
