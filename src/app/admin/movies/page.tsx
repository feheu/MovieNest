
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
}

export default function AdminMoviesPage() {
  const { user, role, loading } = useAuth();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [managedMovies, setManagedMovies] = useState<ManagedMovie[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState("");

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

  async function removeMovie(firestoreId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to remove this movie from MovieNest and all collections?"
    );

    if (!confirmed) return;

    setError("");

    try {
      const managedMovie = managedMovies.find(
        (movie) => movie.firestoreId === firestoreId
      );

      if (!managedMovie) {
        throw new Error("Managed movie not found.");
      }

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

          <h1 className="mt-4 text-3xl font-bold">
            Movie Management
          </h1>

          <p className="mt-2 text-zinc-400">
            Search TMDB and manage movies in MovieNest.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-300">
            {error}
          </div>
        )}

        <section className="mb-12">
          <h2 className="mb-4 text-xl font-semibold">
            Discover Movies
          </h2>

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
                          src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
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

        <section>
          <h2 className="mb-4 text-xl font-semibold">
            Managed Movies ({managedMovies.length})
          </h2>

          {managedMovies.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-zinc-400">
              No managed movies yet. Add movies from Discover Movies above.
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
                        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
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
