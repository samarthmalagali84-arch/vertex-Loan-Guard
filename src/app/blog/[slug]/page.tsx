import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostBySlug, getPostSlugs } from "@/lib/mdx";
import { MDXRemote } from "next-mdx-remote/rsc";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Calendar, Clock, Tag } from "lucide-react";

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
  if (!post) return { title: "Post Not Found" };
  return {
    title: post.meta.title,
    description: post.meta.summary,
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const { meta, content } = post;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Back link */}
      <Link href="/blog">
        <Button variant="ghost" size="sm" className="gap-2 mb-8 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to Dispatches
        </Button>
      </Link>

      {/* Article Header */}
      <header className="mb-12 space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground font-mono">
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-brand" />
            {meta.publishedAt}
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {meta.readingTime}
          </span>
        </div>

        <h1
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-tight"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          {meta.title}
        </h1>

        <p className="text-base sm:text-lg text-muted-foreground leading-relaxed font-sans">
          {meta.summary}
        </p>

        <div className="flex flex-wrap gap-2 pt-2">
          {(meta.tags || []).map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-full text-xs font-mono bg-brand/10 border border-brand/30 text-brand"
            >
              #{tag}
            </span>
          ))}
        </div>
      </header>

      {/* Article Body */}
      <div className="prose dark:prose-invert prose-brand max-w-none prose-headings:font-serif prose-headings:font-bold prose-a:text-brand prose-code:font-mono prose-code:text-brand prose-pre:bg-card prose-pre:border prose-pre:border-border/60">
        <MDXRemote source={content} />
      </div>

      {/* Bottom Footer Note */}
      <div className="mt-16 pt-8 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
        <span>Published by VERTEX Threat Telemetry Lab</span>
        <Link href="/#scan" className="text-brand hover:underline font-semibold">
          Scan a Loan App Now →
        </Link>
      </div>
    </article>
  );
}
