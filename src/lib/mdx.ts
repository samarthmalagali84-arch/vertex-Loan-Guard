import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type { BlogPostMeta } from "@/types";

const postsDirectory = path.join(process.cwd(), "content", "posts");

export function getPostSlugs(): string[] {
  if (!fs.existsSync(postsDirectory)) {
    return [];
  }
  return fs.readdirSync(postsDirectory).filter((file) => file.endsWith(".mdx") || file.endsWith(".md"));
}

export function getPostBySlug(slug: string): { meta: BlogPostMeta; content: string } | null {
  try {
    const realSlug = slug.replace(/\.mdx?$/, "");
    const fullPath = path.join(postsDirectory, `${realSlug}.mdx`);
    const fallbackPath = path.join(postsDirectory, `${realSlug}.md`);
    const targetPath = fs.existsSync(fullPath) ? fullPath : fallbackPath;

    if (!fs.existsSync(targetPath)) {
      return null;
    }

    const fileContents = fs.readFileSync(targetPath, "utf8");
    const { data, content } = matter(fileContents);

    const meta: BlogPostMeta = {
      slug: realSlug,
      title: data.title || "Untitled Post",
      summary: data.summary || "",
      publishedAt: data.publishedAt || new Date().toISOString().split("T")[0],
      tags: data.tags || [],
      readingTime: `${Math.max(1, Math.ceil(content.split(/\s+/).length / 200))} min read`,
    };

    return { meta, content };
  } catch (err) {
    console.error("Error reading post by slug:", err);
    return null;
  }
}

export function getAllPosts(): BlogPostMeta[] {
  const slugs = getPostSlugs();
  const posts = slugs
    .map((slug) => getPostBySlug(slug)?.meta)
    .filter((meta): meta is BlogPostMeta => Boolean(meta))
    .sort((a, b) => (new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()));

  return posts;
}
