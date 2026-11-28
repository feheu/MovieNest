"use client";

import Navbar from "@/components/Navbar";
import { useEffect, useMemo, useState } from "react";
import { Movie } from "@/types/movie";
import { getMovieBackdrop, getMoviePoster } from "@/lib/movie-images";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  // Protect the Discover page
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  // Fetch movies only when authenticated
  useEffect(() => {
    if (authLoading || !user) {
      return;
    }

    async function fetchMovies() {
      setLoading(true);
      setError("");

      try {
        // Fetch TMDB movies
        const response = await fetch(`/api/movies?page=${page}`);

        if (!response.ok) {
          throw new Error("Failed to load movies");
        }

        const tmdbMovies: Movie[] = await response.json();

        // Fetch admin-managed movies from Firestore
        const managedSnapshot = await getDocs(
          collection(db, "managedMovies")
        );

        const managedMovies: Movie[] = managedSnapshot.docs.map((doc) => {
          const data = doc.data();

          return {
            id: data.tmdbId,
            title: data.title,
            poster_path: data.poster_path,
            overview: data.overview,
            release_date: data.release_date,
            backdrop_path: data.poster_path,
            vote_average: data.vote_average ?? 0,
          } as Movie;
        });

        // Combine movies and prevent duplicate IDs
        const combinedMovies = [...managedMovies, ...tmdbMovies];

        const uniqueMovies = combinedMovies.filter(
          (movie, index, self) =>
            index === self.findIndex((m) => m.id === movie.id)
        );

        setMovies(uniqueMovies);
      } catch (err) {
        console.error(err);
        setError("Unable to load movies. Please try again later.");
      } finally {
        setLoading(false);
      }
    }

    fetchMovies();
  }, [page, authLoading, user]);

  const filteredMovies = useMemo(() => {
    return movies.filter((movie) =>
      movie.title.toLowerCase().includes(search.toLowerCase())
    );
  }, [movies, search]);

  const featuredMovie = page === 1 && !search ? movies[0] : undefined;

  // Prevent rendering Discover while authentication is being checked
  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-zinc-700 border-t-amber-400" />
          <p className="text-sm text-zinc-400">Checking authentication...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <Navbar />

      {/* Hero */}
      {featuredMovie && (
        <section className="relative min-h-[550px] overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url(${getMovieBackdrop(
                featuredMovie.backdrop_path
              )})`,
            }}
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-[#09090b]/20" />

          <div className="relative mx-auto flex min-h-[550px] max-w-7xl items-center px-6 py-20">
            <div className="max-w-2xl">
              <span className="mb-5 inline-flex rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-400">
                Featured Movie
              </span>

              <h1 className="mb-6 text-4xl font-black leading-tight tracking-tight md:text-6xl">
                {featuredMovie.title}
              </h1>

              <div className="mb-5 flex flex-wrap items-center gap-4 text-sm text-zinc-300">
                <span className="flex items-center gap-1 text-amber-400">
                  ★ {featuredMovie.vote_average?.toFixed(1)}
                </span>

                <span>
                  {featuredMovie.release_date?.slice(0, 4) || "Unknown"}
                </span>

                <span className="rounded border border-white/20 px-2 py-1 text-xs">
                  Movie
                </span>
              </div>

              <p className="mb-8 max-w-xl leading-7 text-zinc-300">
                {featuredMovie.overview}
              </p>

              <div className="flex flex-wrap gap-4">
                <a
                  href={`/movie/${featuredMovie.id}`}
                  className="rounded-xl bg-amber-400 px-6 py-3 font-semibold text-black transition hover:bg-amber-300"
                >
                  Explore Movie
                </a>

                <a
                  href="#movies"
                  className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 font-semibold transition hover:bg-white/10"
                >
                  Browse Movies
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Movies */}
      <section id="movies" className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-amber-400">
              Discover
            </p>

            <h2 className="text-3xl font-bold tracking-tight">
              Popular Movies
            </h2>

            <p className="mt-2 text-zinc-400">
              Explore movies and build your own collections.
            </p>
          </div>

          {/* Search */}
          <div className="w-full md:max-w-sm">
            <div className="relative">
              <svg
                className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
                />
              </svg>

              <input
                type="text"
                placeholder="Search movies..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-12 pr-4 text-sm outline-none transition placeholder:text-zinc-500 focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/30"
              />
            </div>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse overflow-hidden rounded-xl bg-zinc-900"
              >
                <div className="aspect-[2/3] bg-zinc-800" />
                <div className="p-4">
                  <div className="mb-3 h-4 rounded bg-zinc-800" />
                  <div className="h-3 w-1/2 rounded bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-8 text-center">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {/* Movie Grid */}
        {!loading && !error && (
          <>
            {filteredMovies.length > 0 ? (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {filteredMovies.map((movie) => (
                  <a
                    href={`/movie/${movie.id}`}
                    key={movie.id}
                    className="group overflow-hidden rounded-xl border border-white/5 bg-zinc-900/50 transition duration-300 hover:-translate-y-1 hover:border-amber-400/30 hover:bg-zinc-900"
                  >
                    <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                      <img
                        src={getMoviePoster(movie.poster_path)}
                        alt={movie.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />

                      <div className="absolute right-3 top-3 rounded-lg bg-black/80 px-2 py-1 text-xs font-semibold text-amber-400 backdrop-blur-sm">
                        ★ {movie.vote_average?.toFixed(1)}
                      </div>
                    </div>

                    <div className="p-4">
                      <h3 className="mb-2 line-clamp-1 font-semibold transition group-hover:text-amber-400">
                        {movie.title}
                      </h3>

                      <p className="text-sm text-zinc-500">
                        {movie.release_date?.slice(0, 4) || "Unknown"}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/5 bg-white/[0.02] py-16 text-center">
                <p className="text-lg font-semibold">No movies found</p>
                <p className="mt-2 text-sm text-zinc-500">
                  Try searching with a different movie title.
                </p>
              </div>
            )}
          </>
        )}

        {/* Pagination */}
        {!loading && !error && !search && (
          <div className="mt-12 flex items-center justify-center gap-4">
            <button
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page === 1}
              className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-5 py-3 text-sm font-semibold text-amber-400">
              Page {page}
            </span>

            <button
              onClick={() => setPage((prev) => prev + 1)}
              className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold transition hover:bg-white/10"
            >
              Next
            </button>
          </div>
        )}
      </section>

      {/* Collections Placeholder */}
      <section
        id="collections"
        className="mx-auto max-w-7xl px-6 pb-20"
      >
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 to-zinc-950 p-8 md:p-12">
          <div className="max-w-2xl">
            <span className="text-sm font-semibold uppercase tracking-widest text-amber-400">
              Your personal library
            </span>

            <h2 className="mt-4 text-3xl font-bold">
              Create your own movie collections
            </h2>

            <p className="mt-4 leading-7 text-zinc-400">
              Organize your favorite films into collections. Create lists for
              movie nights, favorites, genres, or anything you can imagine.
            </p>

            <a
              href="/register"
              className="mt-6 inline-block rounded-xl bg-amber-400 px-6 py-3 font-semibold text-black transition hover:bg-amber-300"
            >
              Start Building Your Collection
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-6 py-8 sm:flex-row sm:items-center">
          <div className="font-bold">
            Movie<span className="text-amber-400">Nest</span>
          </div>

          <p className="text-sm text-zinc-500">
            Your movies. Your collections. Your nest.
          </p>

          <p className="text-xs text-zinc-600">
            Movie data provided by TMDB.
          </p>
        </div>
      </footer>
    </main>
  );
}