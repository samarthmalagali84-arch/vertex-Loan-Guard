import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostBySlug, getPostSlugs } from "@/lib/mdx";
import { Button } from "@/components/ui/button";
import { MDXRemote } from "next-mdx-remote/rsc";
import { ArrowLeft, Calendar, Clock } from "lucide-react";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = getPostSlugs();
  return slugs.map((slug) => ({
    slug: slug.replace(/\.mdx?$/, ""),
  }));
}

export async function generateMetadata({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: "Guide Not Found" };
  return {
    title: post.meta.title,
    description: post.meta.summary,
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const { meta, content } = post;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link href="/blog">
        <Button variant="ghost" size="sm" className="gap-2 text-purple-200 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Back to Guides
        </Button>
      </Link>

      <header className="bb-glass rounded-3xl p-7 sm:p-9 space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-purple-200/75">
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-purple-300" />
            {meta.publishedAt}
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-purple-300" />
            {meta.readingTime}
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
          {meta.title}
        </h1>

        <p className="text-sm sm:text-base text-purple-100/75 leading-relaxed">
          {meta.summary}
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {(meta.tags || []).map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-full text-xs bg-purple-950/60 border border-purple-500/30 text-purple-200"
            >
              #{tag}
            </span>
          ))}
        </div>
      </header>

      <div className="bb-glass rounded-3xl p-7 sm:p-9 prose prose-invert max-w-none prose-a:text-purple-300">
        <MDXRemote source={content} />
      </div>
    </article>
  );
}
