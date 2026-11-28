"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  addDoc,
  arrayRemove,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Movie {
  id: number;
  title: string;
  poster_path: string | null;
  overview: string;
  release_date: string;
}

interface ManagedMovie {
  firestoreId: string;
  tmdbId: number;
  title: string;
  poster_path: string | null;
  overview: string;
  release_date: string;
  runtime?: number;
  genres?: string[];
  vote_average?: number;
}

export default function AdminMoviesPage() {
  const { user, role, loading } = useAuth();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [managedMovies, setManagedMovies] = useState<ManagedMovie[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [manualSaving, setManualSaving] = useState(false);
  const [error, setError] = useState("");

  // Manual movie form
  const [manualTitle, setManualTitle] = useState("");
  const [manualPoster, setManualPoster] = useState("");
  const [manualOverview, setManualOverview] = useState("");
  const [manualReleaseDate, setManualReleaseDate] = useState("");
  const [manualRuntime, setManualRuntime] = useState("");
  const [manualGenres, setManualGenres] = useState("");
  const [manualRating, setManualRating] = useState("");

  useEffect(() => {
    if (!loading) {
      if (!user) {
        window.location.href = "/login";
      } else if (role !== "admin") {
        window.location.href = "/";
      }
    }
  }, [user, role, loading]);

  async function fetchMovies(page: number = 1) {
    setLoadingMovies(true);
    setError("");

    try {
      const response = await fetch(`/api/movies?page=${page}`);

      if (!response.ok) {
        throw new Error("Failed to fetch movies.");
      }

      const data = await response.json();
      setMovies(data.results ?? data);
      setCurrentPage(page);
    } catch (err) {
      console.error(err);
      setError("Failed to load movies.");
    } finally {
      setLoadingMovies(false);
    }
  }

  async function fetchManagedMovies() {
    if (!user) return;

    try {
      const snapshot = await getDocs(collection(db, "managedMovies"));

      const result: ManagedMovie[] = snapshot.docs.map((movieDoc) => {
        const data = movieDoc.data();

        return {
          firestoreId: movieDoc.id,
          tmdbId: data.tmdbId,
          title: data.title,
          poster_path: data.poster_path ?? null,
          overview: data.overview ?? "",
          release_date: data.release_date ?? "",
          runtime: data.runtime ?? 0,
          genres: data.genres ?? [],
          vote_average: data.vote_average ?? 0,
        };
      });

      setManagedMovies(result);
    } catch (err) {
      console.error(err);
      setError("Failed to load managed movies.");
    }
  }

  useEffect(() => {
    if (user && role === "admin") {
      fetchMovies(1);
      fetchManagedMovies();
    }
  }, [user, role]);

  function getPosterUrl(posterPath: string | null) {
    if (!posterPath) return null;

    if (posterPath.startsWith("http://") || posterPath.startsWith("https://")) {
      return posterPath;
    }

    return `https://image.tmdb.org/t/p/w500${posterPath}`;
  }

  async function addMovie(movie: Movie) {
    if (!user) return;

    setSaving(movie.id);
    setError("");

    try {
      const duplicate = managedMovies.some(
        (item) => item.tmdbId === movie.id
      );

      if (duplicate) {
        setError("This movie has already been added.");
        return;
      }

      await addDoc(collection(db, "managedMovies"), {
        tmdbId: movie.id,
        title: movie.title,
        poster_path: movie.poster_path,
        overview: movie.overview,
        release_date: movie.release_date,
        runtime: 0,
        genres: [],
        vote_average: 0,
        addedBy: user.uid,
        createdAt: new Date(),
      });

      await fetchManagedMovies();
    } catch (err) {
      console.error(err);
      setError("Failed to add movie.");
    } finally {
      setSaving(null);
    }
  }

  async function addManualMovie(e: React.FormEvent) {
    e.preventDefault();

    if (!user) return;

    setError("");

    if (!manualTitle.trim()) {
      setError("Movie title is required.");
      return;
    }

    if (
      managedMovies.some(
        (movie) =>
          movie.title.trim().toLowerCase() ===
          manualTitle.trim().toLowerCase()
      )
    ) {
      setError("A movie with this title already exists.");
      return;
    }

    const runtime = Number(manualRuntime);
    const rating = Number(manualRating);

    if (manualRuntime && (runtime < 0 || !Number.isFinite(runtime))) {
      setError("Please enter a valid movie duration.");
      return;
    }

    if (
      manualRating &&
      (rating < 0 || rating > 10 || !Number.isFinite(rating))
    ) {
      setError("Rating must be between 0 and 10.");
      return;
    }

    setManualSaving(true);

    try {
      // Negative IDs distinguish manually created movies from TMDB movies.
      const manualMovieId = -Date.now();

      const genres = manualGenres
        .split(",")
        .map((genre) => genre.trim())
        .filter(Boolean);

      await addDoc(collection(db, "managedMovies"), {
        tmdbId: manualMovieId,
        title: manualTitle.trim(),
        poster_path: manualPoster.trim() || null,
        overview: manualOverview.trim(),
        release_date: manualReleaseDate,
        runtime: runtime || 0,
        genres,
        vote_average: rating || 0,
        addedBy: user.uid,
        createdAt: new Date(),
        manuallyCreated: true,
      });

      setManualTitle("");
      setManualPoster("");
      setManualOverview("");
      setManualReleaseDate("");
      setManualRuntime("");
      setManualGenres("");
      setManualRating("");

      await fetchManagedMovies();
    } catch (err) {
      console.error(err);
      setError("Failed to create movie.");
    } finally {
      setManualSaving(false);
    }
  }

  async function removeMovie(firestoreId: string) {
    const managedMovie = managedMovies.find(
      (movie) => movie.firestoreId === firestoreId
    );

    if (!managedMovie) {
      setError("Managed movie not found.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove "${managedMovie.title}" from MovieNest and all collections?`
    );

    if (!confirmed) return;

    setError("");

    try {
      const tmdbId = managedMovie.tmdbId;

      const collectionsQuery = query(
        collection(db, "collections"),
        where("movieIds", "array-contains", tmdbId)
      );

      const collectionsSnapshot = await getDocs(collectionsQuery);

      await Promise.all(
        collectionsSnapshot.docs.map((collectionDoc) =>
          updateDoc(doc(db, "collections", collectionDoc.id), {
            movieIds: arrayRemove(tmdbId),
            updatedAt: new Date(),
          })
        )
      );

      await deleteDoc(doc(db, "managedMovies", firestoreId));

      await fetchManagedMovies();
    } catch (err) {
      console.error(err);
      setError(
        "Failed to remove movie. Check Firestore permissions and try again."
      );
    }
  }

  async function searchMovies(queryText: string) {
    setSearch(queryText);
    setError("");

    if (!queryText.trim()) {
      await fetchMovies(1);
      return;
    }

    setLoadingMovies(true);

    try {
      const response = await fetch(
        `/api/movies/search?query=${encodeURIComponent(queryText)}`
      );

      if (!response.ok) {
        throw new Error("Search failed.");
      }

      const data = await response.json();
      setMovies(data.results ?? data);
    } catch (err) {
      console.error(err);
      setError("Failed to search movies.");
    } finally {
      setLoadingMovies(false);
    }
  }

  if (loading || role !== "admin") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-white">
        <p className="animate-pulse text-zinc-400">
          Checking admin access...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#09090b] px-6 py-10 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <a
            href="/admin"
            className="text-sm text-zinc-400 transition hover:text-amber-400"
          >
            ← Back to Admin Dashboard
          </a>

          <h1 className="mt-4 text-3xl font-bold">Movie Management</h1>

          <p className="mt-2 text-zinc-400">
            Create movies manually, search TMDB, and manage movies in MovieNest.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-300">
            {error}
          </div>
        )}

        {/* Manual Movie Creation */}
        <section className="mb-12 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <h2 className="mb-2 text-xl font-semibold">Create Movie Manually</h2>

          <p className="mb-6 text-sm text-zinc-400">
            Add a movie directly to MovieNest without using TMDB.
          </p>

          <form onSubmit={addManualMovie} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Movie Title *
                </label>

                <input
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  required
                  placeholder="Enter movie title"
                  className="w-full rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Poster URL
                </label>

                <input
                  type="url"
                  value={manualPoster}
                  onChange={(e) => setManualPoster(e.target.value)}
                  placeholder="https://example.com/poster.jpg"
                  className="w-full rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Release Date
                </label>

                <input
                  type="date"
                  value={manualReleaseDate}
                  onChange={(e) => setManualReleaseDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Duration (minutes)
                </label>

                <input
                  type="number"
                  min="0"
                  value={manualRuntime}
                  onChange={(e) => setManualRuntime(e.target.value)}
                  placeholder="120"
                  className="w-full rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Genres
                </label>

                <input
                  value={manualGenres}
                  onChange={(e) => setManualGenres(e.target.value)}
                  placeholder="Action, Drama, Thriller"
                  className="w-full rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
                />

                <p className="mt-1 text-xs text-zinc-500">
                  Separate genres with commas.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Rating (0–10)
                </label>

                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={manualRating}
                  onChange={(e) => setManualRating(e.target.value)}
                  placeholder="8.5"
                  className="w-full rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Description
              </label>

              <textarea
                value={manualOverview}
                onChange={(e) => setManualOverview(e.target.value)}
                rows={4}
                placeholder="Enter movie description..."
                className="w-full resize-y rounded-xl border border-zinc-800 bg-black/30 px-4 py-3 outline-none transition focus:border-amber-400"
              />
            </div>

            {manualPoster.trim() && (
              <div>
                <p className="mb-2 text-sm text-zinc-400">Poster Preview</p>

                <div className="w-40 overflow-hidden rounded-xl border border-zinc-800">
                  <img
                    src={manualPoster}
                    alt="Movie poster preview"
                    className="aspect-[2/3] w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={manualSaving}
              className="rounded-xl bg-amber-400 px-6 py-3 font-semibold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {manualSaving ? "Creating Movie..." : "Create Movie"}
            </button>
          </form>
        </section>

        {/* TMDB Discover */}
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-semibold">Discover Movies</h2>

          <input
            type="text"
            value={search}
            onChange={(e) => searchMovies(e.target.value)}
            placeholder="Search movies..."
            className="mb-6 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 outline-none transition focus:border-amber-400"
          />

          {loadingMovies ? (
            <p className="text-zinc-400">Loading movies...</p>
          ) : movies.length === 0 ? (
            <p className="text-zinc-400">No movies found.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {movies.map((movie) => {
                const alreadyAdded = managedMovies.some(
                  (item) => item.tmdbId === movie.id
                );

                return (
                  <div
                    key={movie.id}
                    className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
                  >
                    <div className="aspect-[2/3] bg-zinc-800">
                      {movie.poster_path ? (
                        <img
                          src={getPosterUrl(movie.poster_path) ?? ""}
                          alt={movie.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-zinc-500">
                          No Poster
                        </div>
                      )}
                    </div>

                    <div className="p-3">
                      <h3 className="line-clamp-2 font-semibold">
                        {movie.title}
                      </h3>

                      <p className="mt-1 text-sm text-zinc-400">
                        {movie.release_date || "Unknown release date"}
                      </p>

                      <button
                        onClick={() => addMovie(movie)}
                        disabled={alreadyAdded || saving === movie.id}
                        className={`mt-3 w-full rounded-lg px-3 py-2 text-sm font-medium transition ${
                          alreadyAdded
                            ? "cursor-not-allowed bg-zinc-800 text-zinc-500"
                            : "bg-amber-400 text-black hover:bg-amber-300"
                        }`}
                      >
                        {saving === movie.id
                          ? "Adding..."
                          : alreadyAdded
                            ? "Already Added"
                            : "Add Movie"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!loadingMovies && !search.trim() && (
            <div className="mt-8 flex items-center justify-center gap-4">
              <button
                onClick={() => fetchMovies(currentPage - 1)}
                disabled={currentPage <= 1}
                className="rounded-lg border border-zinc-700 px-5 py-2 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>

              <span className="text-sm text-zinc-400">
                Page {currentPage}
              </span>

              <button
                onClick={() => fetchMovies(currentPage + 1)}
                className="rounded-lg border border-zinc-700 px-5 py-2 transition hover:bg-zinc-800"
              >
                Next →
              </button>
            </div>
          )}
        </section>

        {/* Managed Movies */}
        <section>
          <h2 className="mb-4 text-xl font-semibold">
            Managed Movies ({managedMovies.length})
          </h2>

          {managedMovies.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-zinc-400">
              No managed movies yet. Add movies above.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {managedMovies.map((movie) => (
                <div
                  key={movie.firestoreId}
                  className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
                >
                  <div className="aspect-[2/3] bg-zinc-800">
                    {movie.poster_path ? (
                      <img
                        src={getPosterUrl(movie.poster_path) ?? ""}
                        alt={movie.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-zinc-500">
                        No Poster
                      </div>
                    )}
                  </div>

                  <div className="p-3">
                    <h3 className="line-clamp-2 font-semibold">
                      {movie.title}
                    </h3>

                    <p className="mt-1 text-sm text-zinc-400">
                      {movie.release_date || "Unknown release date"}
                    </p>

                    {movie.runtime ? (
                      <p className="mt-1 text-xs text-zinc-500">
                        {movie.runtime} minutes
                      </p>
                    ) : null}

                    {movie.genres && movie.genres.length > 0 ? (
                      <p className="mt-1 line-clamp-2 text-xs text-zinc-500">
                        {movie.genres.join(", ")}
                      </p>
                    ) : null}

                    {movie.vote_average ? (
                      <p className="mt-1 text-xs text-amber-400">
                        ★ {movie.vote_average.toFixed(1)}
                      </p>
                    ) : null}

                    <button
                      onClick={() => removeMovie(movie.firestoreId)}
                      className="mt-3 w-full rounded-lg bg-red-500/10 px-3 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20"
                    >
                      Remove Movie
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}