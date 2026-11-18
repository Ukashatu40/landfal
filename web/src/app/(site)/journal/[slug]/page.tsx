import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publicGet } from '@/lib/api/server';
import { formatDate } from '@/lib/format';
import type { Post } from '@/lib/api/types';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  return (await publicGet<Post>(`/posts/${encodeURIComponent(slug)}`, undefined, 60))?.data ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return p
    ? { title: p.seo_meta_title || p.title, description: p.seo_meta_description || undefined }
    : {};
}

export default async function PostPage({ params }: Props) {
  const post = await load((await params).slug);
  if (!post) notFound();

  // Content is rendered as text, never as HTML, so a compromised editor account
  // cannot inject script into the public site.
  // A line starting with "## " is a subheading; everything else is a paragraph.
  const blocks = post.content
    .split(/\n/)
    .reduce<string[]>((acc, line) => {
      if (/^##\s/.test(line) || !line.trim()) acc.push(line);
      else if (acc.length && acc[acc.length - 1].trim() && !/^##\s/.test(acc[acc.length - 1])) acc[acc.length - 1] += `\n${line}`;
      else acc.push(line);
      return acc;
    }, [])
    .map((b) => b.trim())
    .filter(Boolean);
  const author = post.author ? `${post.author.firstName} ${post.author.lastName}` : null;

  return (
    <article className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <p className="text-sm text-muted"><Link href="/journal" className="underline underline-offset-2">Journal</Link></p>
      <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">{post.title}</h1>
      <p className="mt-3 text-muted">
        {[author, formatDate(post.published_at ?? post.created_at), post.read_time_minutes ? `${post.read_time_minutes} min read` : null]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="mt-8 space-y-5 text-lg leading-[1.75]">
        {blocks.map((b, i) =>
          b.startsWith('## ') ? (
            <h2 key={i} className="pt-4 text-2xl font-bold">
              {b.slice(3)}
            </h2>
          ) : (
            <p key={i} className="whitespace-pre-line">
              {b}
            </p>
          ),
        )}
      </div>
    </article>
  );
}
