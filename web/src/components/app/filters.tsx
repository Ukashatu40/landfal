'use client';

import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/field';
import { useDebounce } from '@/hooks/use-debounce';

/** Search box that reports a debounced value, so typing doesn't hit the API per keystroke. */
export function SearchBox({ onSearch, placeholder = 'Search', label = 'Search' }: { onSearch: (value: string) => void; placeholder?: string; label?: string }) {
  const [value, setValue] = useState('');
  const debounced = useDebounce(value, 350);
  useEffect(() => onSearch(debounced.trim()), [debounced, onSearch]);
  return (
    // Results update as you type; Enter applies the search immediately.
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); onSearch(value.trim()); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <Input type="search" name="q" autoComplete="off" aria-label={label} className="pl-9" placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
    </form>
  );
}
