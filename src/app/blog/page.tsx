import React from "react";
import Link from "next/link";
import { getAllPosts } from "@/lib/mdx";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { BookOpen, Calendar, Clock, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Security Research Blog",
  description: "Technical analyses, regulatory briefings, and threat telemetry reports from the VERTEX defense lab.",
};

export default function BlogIndexPage() {
  const posts = getAllPosts();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col items-center text-center mb-16">
        <Badge variant="brand" className="mb-3 px-3 py-1 font-mono text-xs">
          <BookOpen className="h-3.5 w-3.5 mr-1" />
          VERTEX Security Dispatch
        </Badge>

        <h1
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Research & Threat Dispatches
        </h1>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-xl leading-relaxed font-sans">
          Deep-dives into Android malware heuristics, RBI DLA compliance frameworks, and ScamScope machine learning datasets.
        </p>
      </div>

      <div className="space-y-6">
        {posts.map((post) => (
          <Link key={post.slug} href={`/blog/${post.slug}`} className="block group">
            <Card className="hover:border-brand/50 transition-all duration-300 p-6 sm:p-8 bg-card/60 backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-3 font-mono">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-brand" />
                  {post.publishedAt}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {post.readingTime}
                </span>
              </div>

              <CardTitle className="text-xl sm:text-2xl font-heading text-foreground group-hover:text-brand transition-colors mb-2">
                {post.title}
              </CardTitle>

              <CardDescription className="text-sm sm:text-base text-foreground/80 leading-relaxed font-sans mb-4">
                {post.summary}
              </CardDescription>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/30">
                <div className="flex flex-wrap gap-1.5">
                  {(post.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded text-[11px] font-mono bg-muted/60 text-muted-foreground border border-border/40"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <span className="text-xs font-semibold text-brand flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Read Dispatch <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
