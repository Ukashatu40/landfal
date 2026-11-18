import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/feedback';
import { PageIntro, Pager } from '@/components/site/pager';
import { PostRow, RowList } from '@/components/site/rows';
import { publicGet } from '@/lib/api/server';
import type { Post } from '@/lib/api/types';

export const metadata: Metadata = {
  title: 'Journal',
  description: 'Guides on applications, visas, funding and life abroad.',
};

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const result = await publicGet<Post[]>('/posts', { page: sp.page, limit: 10, sort: 'latest' }, 60);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <PageIntro title="Journal">Guides on applications, visas, funding and life abroad.</PageIntro>
      {!result ? (
        <EmptyState title="The journal is temporarily unavailable">Please try again in a moment.</EmptyState>
      ) : result.data.length === 0 ? (
        <EmptyState title="No articles yet">New guides are on the way.</EmptyState>
      ) : (
        <>
          <RowList>{result.data.map((p) => <PostRow key={p.id} post={p} />)}</RowList>
          <Pager meta={result.meta} basePath="/journal" params={{}} />
        </>
      )}
    </div>
  );
}
