"use client";

import { useState, useMemo, useEffect, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { Search, X } from "lucide-react";
import type { BlogPost, BlogCategory } from "@/lib/lakes-data";
import { HERO_IMAGE_URL } from "@/lib/site-constants";
import { getBlogPostCategory } from "@/lib/lakes-data";

function PostImage({ src, alt, sizes, quality, className }: {
  src: string; alt: string; sizes?: string; quality?: number; className?: string;
}) {
  const [imgSrc, setImgSrc] = useState(src);
  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      sizes={sizes}
      quality={quality}
      className={className}
      onError={() => setImgSrc(HERO_IMAGE_URL)}
    />
  );
}

interface Props {
  posts: BlogPost[];
  categories: BlogCategory[];
}

// The category filter lives in ?category=. It is read from the address bar in the browser
// only: with useSearchParams the static page rendered just a loading spinner, so the HTML
// that search engines fetch had no links to the posts. The server renders every post.
function subscribeToAddress(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}
const categoryInAddress = () => new URLSearchParams(window.location.search).get("category") ?? "";

export default function BlogClient({ posts, categories }: Props) {
  const getCategoryForPost = getBlogPostCategory;
  const activeCategory = useSyncExternalStore(subscribeToAddress, categoryInAddress, () => "");

  const [query, setQuery] = useState("");

  // Reset search when category changes
  useEffect(() => {
    setQuery("");
  }, [activeCategory]);

  function selectCategory(slug: string) {
    const params = new URLSearchParams(window.location.search);
    if (slug) {
      params.set("category", slug);
    } else {
      params.delete("category");
    }
    const qs = params.toString();
    window.history.pushState(null, "", qs ? `/blog?${qs}` : "/blog");
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  const filtered = useMemo(() => {
    // Sort newest first by actual date value
    let result = [...posts].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    if (activeCategory) {
      result = result.filter((p) => p.categorySlug === activeCategory);
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          getCategoryForPost(p)?.label.toLowerCase().includes(q)
      );
    }
    return result;
  }, [posts, activeCategory, query, getCategoryForPost]);

  // When browsing all posts with no filter, promote the newest as a featured hero
  const showFeatured = !activeCategory && !query && filtered.length > 0;
  const featuredPost = showFeatured ? filtered[0] : null;
  const gridPosts = showFeatured ? filtered.slice(1) : filtered;
  const featuredCat = featuredPost ? getCategoryForPost(featuredPost) : null;

  const activeCat = categories.find((c) => c.slug === activeCategory);

  return (
    <>
      {/* ── Search bar ────────────────────────────────────────────── */}
      <div className="max-w-2xl mx-auto px-4 mb-6 -mt-6 relative z-20">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search posts…"
            className="w-full bg-white border border-gray-200 rounded-2xl py-3.5 pl-11 pr-10 text-[#14231C] text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#C4782A]/40 focus:border-[#C4782A] transition-all placeholder:text-gray-400"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
            >
              <X className="w-3 h-3 text-gray-500" />
            </button>
          )}
        </div>
      </div>

      {/* ── Category filter ────────────────────────────────────────── */}
      <div className="bg-[#EAEDE8] border-b border-gray-100 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex flex-wrap gap-2 justify-center">
            <button
              onClick={() => selectCategory("")}
              className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeCategory === ""
                  ? "bg-[#14231C] text-white shadow"
                  : "bg-white text-gray-600 border border-gray-200 hover:border-[#14231C] hover:text-[#14231C]"
              }`}
            >
              All posts
              <span className="ml-1.5 opacity-60 font-normal">{posts.length}</span>
            </button>
            {categories.map((cat) => {
              const count = posts.filter((p) => p.categorySlug === cat.slug).length;
              if (count === 0) return null;
              const isActive = activeCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  onClick={() => selectCategory(cat.slug)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? "text-white shadow"
                      : "bg-white text-gray-600 border border-gray-200 hover:text-[#14231C] hover:border-gray-300"
                  }`}
                  style={isActive ? { backgroundColor: cat.color } : {}}
                >
                  {cat.label}
                  <span className="ml-1.5 opacity-60 font-normal">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Results header ─────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 pt-8 pb-2 flex items-center justify-between">
        <div>
          {query ? (
            <p className="text-sm text-gray-500">
              <span className="font-semibold text-[#14231C]">{filtered.length}</span> post{filtered.length !== 1 ? "s" : ""} matching &ldquo;{query}&rdquo;
            </p>
          ) : activeCat ? (
            <div>
              <p className="font-display text-xl font-bold text-[#14231C]">{activeCat.label}</p>
              <p className="text-sm text-gray-500 mt-0.5">{activeCat.description}</p>
            </div>
          ) : null}
        </div>
        {(query || activeCategory) && (
          <button
            onClick={() => { setQuery(""); selectCategory(""); }}
            className="text-xs text-gray-400 hover:text-[#14231C] flex items-center gap-1 transition-colors"
          >
            <X className="w-3 h-3" /> Clear filters
          </button>
        )}
      </div>

      {/* ── Featured post hero ─────────────────────────────────────── */}
      {featuredPost && (
        <div className="max-w-6xl mx-auto px-4 mb-4">
          <Link
            href={`/blog/${featuredPost.slug}`}
            className="group block rounded-2xl overflow-hidden border border-gray-100 hover:border-[#C4782A]/40 hover:shadow-xl transition-all bg-white"
          >
            <div className="flex flex-col md:flex-row">
              {/* Image */}
              <div className="relative h-56 md:h-72 md:w-[45%] overflow-hidden flex-none">
                <PostImage
                  src={featuredPost.image}
                  alt={featuredPost.imageAlt ?? featuredPost.title}
                  sizes="(max-width: 768px) 100vw, 45vw"
                  quality={85}
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent md:bg-gradient-to-r md:from-transparent md:to-black/10" />
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="bg-[#14231C] text-[#C4782A] text-[11px] font-bold px-3 py-1.5 rounded-full shadow">
                    Latest
                  </span>
                  {featuredCat && (
                    <span
                      className="text-white text-[11px] font-bold px-2.5 py-1.5 rounded-full shadow"
                      style={{ backgroundColor: featuredCat.color }}
                    >
                      {featuredCat.label}
                    </span>
                  )}
                </div>
              </div>
              {/* Text */}
              <div className="flex flex-col justify-center p-7 md:p-10 flex-1">
                <p className="text-gray-400 text-xs mb-3 uppercase tracking-wider">{featuredPost.sponsor ? `Sponsored · ${featuredPost.date}` : featuredPost.date}</p>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-[#14231C] leading-snug mb-4 group-hover:text-[#C4782A] transition-colors">
                  {featuredPost.title}
                </h2>
                <p className="text-gray-500 text-[0.9375rem] leading-relaxed line-clamp-3 mb-6">
                  {featuredPost.excerpt}
                </p>
                <span className="self-start inline-flex items-center gap-2 bg-[#14231C] group-hover:bg-[#C4782A] text-white font-semibold text-sm px-5 py-2.5 rounded-full transition-colors">
                  Read the full post →
                </span>
              </div>
            </div>
          </Link>
        </div>
      )}

      {/* ── Post grid ─────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 pb-12">
        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">✍️</div>
            <h3 className="font-display text-xl font-bold text-[#14231C] mb-2">
              {query ? `No posts found for "${query}"` : "No posts in this category yet"}
            </h3>
            <p className="text-gray-500 text-sm">
              {query ? "Try a different search term." : "Try another category."}
            </p>
            <button
              onClick={() => { setQuery(""); selectCategory(""); }}
              className="mt-5 text-sm font-semibold text-[#C4782A] hover:underline"
            >
              View all posts →
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
            {gridPosts.map((post) => {
              const cat = getCategoryForPost(post);
              return (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="group bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-[#C4782A]/30 hover:shadow-lg transition-all flex flex-col"
                >
                  {/* Thumbnail */}
                  <div className="relative h-48 overflow-hidden bg-[#14231C] flex-none">
                    <PostImage
                      src={post.image}
                      alt={post.imageAlt ?? post.title}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      quality={70}
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {cat && (
                      <span
                        className="absolute top-3 left-3 text-white text-[11px] font-bold px-2.5 py-1 rounded-full shadow"
                        style={{ backgroundColor: cat.color }}
                      >
                        {cat.label}
                      </span>
                    )}
                  </div>
                  {/* Body */}
                  <div className="p-5 flex flex-col flex-1">
                    <p className="text-[11px] text-gray-400 mb-2">{post.sponsor ? `Sponsored · ${post.date}` : post.date}</p>
                    <h2 className="font-display font-bold text-[#14231C] text-lg leading-snug mb-2 group-hover:text-[#C4782A] transition-colors line-clamp-2">
                      {post.title}
                    </h2>
                    {/* No flex-1 on the clamped line: a taller neighbour stretched it and showed part of a third line (20 Dec 2026). */}
                    <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">{post.excerpt}</p>
                    <span className="mt-auto pt-4 text-[#C4782A] text-sm font-semibold group-hover:translate-x-1 transition-transform inline-block">
                      Read more →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Browse by category (no filter active, no search) ──────── */}
      {!activeCategory && !query && (
        <div className="max-w-6xl mx-auto px-4 pb-16">
          <h2 className="font-display text-2xl font-bold text-[#14231C] mb-6">Browse by category</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {categories.map((cat) => {
              const count = posts.filter((p) => p.categorySlug === cat.slug).length;
              if (count === 0) return null;
              return (
                <button
                  key={cat.slug}
                  onClick={() => selectCategory(cat.slug)}
                  className="flex flex-col items-start p-4 bg-white border border-gray-100 rounded-2xl hover:border-[#C4782A]/30 hover:shadow-md transition-all text-left group"
                >
                  <span className="w-6 h-1 rounded-full mb-3 flex-none" style={{ backgroundColor: cat.color }} aria-hidden="true" />
                  <span className="font-semibold text-[#14231C] text-sm leading-tight group-hover:text-[#C4782A] transition-colors">{cat.label}</span>
                  <span className="text-xs text-gray-400 mt-1">{count} post{count !== 1 ? "s" : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
