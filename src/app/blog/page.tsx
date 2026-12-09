import React from "react";
import Link from "next/link";
import { getAllPosts } from "@/lib/mdx";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle, CardDescription } from "@/components/ui/card";
import { BookOpen, Calendar, Clock, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Borrower Safety Guides",
  description: "Digital lending safety briefings and consumer protection guides from BorrowBeacon.",
};

export default function BlogIndexPage() {
  const posts = getAllPosts();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-5 sm:space-y-10">
      <div className="text-center space-y-2 sm:space-y-3">
        <Badge variant="brand">
          <BookOpen className="h-3.5 w-3.5 mr-1.5 text-amber-300 shrink-0" />
          BORROWBEACON SAFETY GUIDES
        </Badge>
        <h1 className="text-[24px] sm:text-5xl font-extrabold text-white leading-tight">
          Digital Lending <span className="bb-purple-text">Briefings</span>
        </h1>
        <p className="text-[13px] sm:text-base text-purple-100/75 max-w-xl mx-auto leading-relaxed">
          Guides on digital lending rules, predatory loan-app warning signs, and safe borrowing habits.
        </p>
      </div>

      <div className="space-y-3 sm:space-y-5">
        {posts.map((post) => (
          <Link key={post.slug} href={`/blog/${post.slug}`} className="block group">
            <Card className="bb-glass-hover p-4 sm:p-8 space-y-2.5 sm:space-y-3">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11.5px] sm:text-xs text-purple-200/75">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-purple-300" />
                  {post.publishedAt}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-purple-300" />
                  {post.readingTime}
                </span>
              </div>

              <CardTitle className="text-[16px] sm:text-2xl text-white group-hover:text-purple-300 transition-colors leading-snug">
                {post.title}
              </CardTitle>

              <CardDescription className="text-[13px] sm:text-base text-purple-100/75 leading-relaxed">
                {post.summary}
              </CardDescription>

              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-2.5 sm:pt-3 border-t border-purple-500/20">
                <div className="flex flex-wrap gap-1.5">
                  {(post.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full text-[11px] bg-purple-950/60 text-purple-200 border border-purple-500/25"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <span className="text-xs font-semibold text-purple-300 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Read Guide <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
