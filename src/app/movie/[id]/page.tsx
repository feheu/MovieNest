"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MovieDetails } from "@/types/movie";
import { getMovieBackdrop, getMoviePoster } from "@/lib/movie-images";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

export default function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [movieId, setMovieId] = useState("");

  // Resolve movie ID
  useEffect(() => {
    params.then((resolvedParams) => {
      setMovieId(resolvedParams.id);
    });
  }, [params]);

  // Authentication guard
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  // Fetch movie only when authenticated
  useEffect(() => {
    if (authLoading || !user || !movieId) return;

    async function fetchMovie() {
      try {
        const numericId = Number(movieId);

        // Admin-created movies use negative IDs and are stored in Firestore.
        if (numericId < 0) {
          const managedMoviesQuery = query(
            collection(db, "managedMovies"),
            where("tmdbId", "==", numericId)
          );

          const snapshot = await getDocs(managedMoviesQuery);

          if (snapshot.empty) {
            throw new Error("Manually created movie not found");
          }

          const data = snapshot.docs[0].data();

          const manualMovie: MovieDetails = {
            id: data.tmdbId,
            title: data.title,
            overview: data.overview ?? "",
            poster_path: data.poster_path ?? null,
            backdrop_path: data.poster_path ?? null,
            release_date: data.release_date ?? "",
            vote_average: data.vote_average ?? 0,
            runtime: data.runtime ?? 0,
            tagline: "",
            genres: (data.genres ?? []).map(
              (genre: string, index: number) => ({
                id: index,
                name: genre,
              })
            ),
          };

          setMovie(manualMovie);
        } else {
          // Normal TMDB movies
          const response = await fetch(`/api/movies/${movieId}`);

          if (!response.ok) {
            throw new Error("Failed to load movie details");
          }

          const data: MovieDetails = await response.json();
          setMovie(data);
        }
      } catch (err) {
        console.error(err);
        setError("Unable to load movie details.");
      } finally {
        setLoading(false);
      }
    }

    fetchMovie();
  }, [authLoading, user, movieId]);

  // Redirect/loading protection
  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-zinc-700 border-t-amber-400" />
          <p className="text-zinc-400">Checking authentication...</p>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#09090b] px-6 py-20 text-white">
        <div className="mx-auto max-w-7xl animate-pulse">
          <div className="h-96 rounded-2xl bg-zinc-900" />
          <div className="mt-8 h-8 w-1/2 rounded bg-zinc-900" />
          <div className="mt-4 h-4 w-1/3 rounded bg-zinc-900" />
        </div>
      </main>
    );
  }

  if (error || !movie) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-6 text-white">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Movie not found</h1>
          <p className="mt-3 text-zinc-400">{error}</p>
          <a
            href="/"
            className="mt-6 inline-block rounded-xl bg-amber-400 px-6 py-3 font-semibold text-black"
          >
            Return Home
          </a>
        </div>
      </main>
    );
  }

  // Handle absolute image URLs for manually created movies
  const posterImage = movie.poster_path
    ? movie.poster_path.startsWith("http")
      ? movie.poster_path
      : getMoviePoster(movie.poster_path)
    : getMoviePoster(movie.poster_path);

  const backdropImage = movie.backdrop_path
    ? movie.backdrop_path.startsWith("http")
      ? movie.backdrop_path
      : getMovieBackdrop(movie.backdrop_path)
    : getMovieBackdrop(movie.backdrop_path);

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#09090b]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="/" className="flex items-center gap-2">
            <span className="text-2xl font-black text-amber-400">M</span>
            <span className="text-xl font-bold tracking-tight">
              Movie<span className="text-amber-400">Nest</span>
            </span>
          </a>

          <div className="flex items-center gap-6">
            <a
              href="/"
              className="text-sm text-zinc-300 transition hover:text-white"
            >
              Home
            </a>
            <a
              href="/#movies"
              className="text-sm text-zinc-300 transition hover:text-white"
            >
              Movies
            </a>
            <a
              href="/#collections"
              className="text-sm text-zinc-300 transition hover:text-white"
            >
              Collections
            </a>
          </div>
        </div>
      </nav>

      {/* Backdrop */}
      <section className="relative min-h-[450px] overflow-hidden md:min-h-[550px]">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${backdropImage})`,
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-[#09090b]/30" />

        <div className="relative mx-auto flex min-h-[450px] max-w-7xl items-end px-6 py-16 md:min-h-[550px]">
          <div className="max-w-3xl">
            <a
              href="/"
              className="mb-8 inline-block text-sm text-zinc-400 transition hover:text-amber-400"
            >
              ← Back to Movies
            </a>

            {movie.tagline && (
              <p className="mb-4 text-sm font-medium italic text-amber-400">
                {movie.tagline}
              </p>
            )}

            <h1 className="mb-6 text-4xl font-black leading-tight md:text-6xl">
              {movie.title}
            </h1>

            <div className="mb-6 flex flex-wrap items-center gap-4 text-sm text-zinc-300">
              <span className="text-amber-400">
                ★ {movie.vote_average?.toFixed(1)}
              </span>

              <span>{movie.release_date || "Unknown release date"}</span>

              {movie.runtime > 0 && (
                <span>
                  {Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m
                </span>
              )}
            </div>

            <div className="mb-6 flex flex-wrap gap-2">
              {movie.genres?.map((genre) => (
                <span
                  key={genre.id}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-zinc-300"
                >
                  {genre.name}
                </span>
              ))}
            </div>

            <p className="max-w-2xl leading-7 text-zinc-300">
              {movie.overview || "No description available."}
            </p>
          </div>
        </div>
      </section>

      {/* Details */}
      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="grid gap-10 md:grid-cols-[280px_1fr]">
          <div className="mx-auto w-full max-w-[280px]">
            <img
              src={posterImage}
              alt={movie.title}
              className="w-full rounded-2xl border border-white/10 shadow-2xl"
            />
          </div>

          <div>
            <h2 className="mb-6 text-2xl font-bold">About the Movie</h2>

            <p className="mb-8 leading-8 text-zinc-400">
              {movie.overview || "No description available."}
            </p>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <p className="mb-2 text-sm text-zinc-500">Rating</p>
                <p className="text-xl font-bold text-amber-400">
                  ★ {movie.vote_average?.toFixed(1)}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <p className="mb-2 text-sm text-zinc-500">Release Date</p>
                <p className="text-xl font-bold">
                  {movie.release_date || "Unknown"}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <p className="mb-2 text-sm text-zinc-500">Runtime</p>
                <p className="text-xl font-bold">
                  {movie.runtime > 0
                    ? `${movie.runtime} minutes`
                    : "Unknown"}
                </p>
              </div>
            </div>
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