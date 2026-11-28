"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { use } from "react";
import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  collection,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

interface Movie {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  overview?: string;
  release_date?: string;
  vote_average?: number;
}

interface CollectionData {
  id: string;
  name: string;
  userId: string;
  movieIds: number[];
}

export default function CollectionDetailClient({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: collectionId } = use(params);
  const { user, loading: authLoading } = useAuth();

  const [collectionData, setCollectionData] =
    useState<CollectionData | null>(null);

  const [collectionMovies, setCollectionMovies] = useState<Movie[]>([]);
  const [popularMovies, setPopularMovies] = useState<Movie[]>([]);
  const [searchResults, setSearchResults] = useState<Movie[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);

  const [pageLoading, setPageLoading] = useState(true);
  const [moviesLoading, setMoviesLoading] = useState(true);
  const [error, setError] = useState("");

  // Rename collection state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const isSearching = searchQuery.trim().length > 0;

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      window.location.href = "/login";
      return;
    }

    loadCollection();
    loadPopularMovies();
  }, [user, authLoading, collectionId]);

  // Search debounce
  useEffect(() => {
    const query = searchQuery.trim();

    if (!query) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/movies/search?query=${encodeURIComponent(query)}`
        );

        if (!response.ok) {
          throw new Error("Search failed");
        }

        const data = await response.json();
        const tmdbResults: Movie[] = data.results || data;

        // Include admin-created movies in search results as well.
        const managedSnapshot = await getDocs(
          collection(db, "managedMovies")
        );

        const managedResults: Movie[] = managedSnapshot.docs
          .map((document) => {
            const movieData = document.data();

            return {
              id: movieData.tmdbId,
              title: movieData.title,
              poster_path: movieData.poster_path ?? null,
              backdrop_path: movieData.poster_path ?? null,
              overview: movieData.overview ?? "",
              release_date: movieData.release_date ?? "",
              vote_average: movieData.vote_average ?? 0,
            } as Movie;
          })
          .filter((movie) =>
            movie.title.toLowerCase().includes(query.toLowerCase())
          );

        const combined = [...managedResults, ...tmdbResults];

        setSearchResults(
          combined.filter(
            (movie, index, list) =>
              list.findIndex((item) => item.id === movie.id) === index
          )
        );
      } catch (error) {
        console.error("Search error:", error);
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!collectionData) return;

    loadCollectionMovies(collectionData.movieIds);
  }, [collectionData]);

  async function loadCollection() {
    if (!user) return;

    try {
      const collectionRef = doc(db, "collections", collectionId);
      const collectionSnap = await getDoc(collectionRef);

      if (!collectionSnap.exists()) {
        setError("Collection not found.");
        setPageLoading(false);
        return;
      }

      const data = collectionSnap.data();

      if (data.userId !== user.uid) {
        setError("You do not have permission to view this collection.");
        setPageLoading(false);
        return;
      }

      setCollectionData({
        id: collectionSnap.id,
        name: data.name,
        userId: data.userId,
        movieIds: data.movieIds || [],
      });

      setPageLoading(false);
    } catch (error) {
      console.error("Failed to load collection:", error);
      setError("Failed to load collection.");
      setPageLoading(false);
    }
  }

  async function loadPopularMovies() {
    try {
      const response = await fetch("/api/movies");

      if (!response.ok) {
        throw new Error("Failed to fetch popular movies");
      }

      const data = await response.json();
      const tmdbMovies: Movie[] = data.results || data;

      // Fetch admin-created movies from Firestore.
      const managedSnapshot = await getDocs(
        collection(db, "managedMovies")
      );

      const managedMovies: Movie[] = managedSnapshot.docs.map(
        (document) => {
          const movieData = document.data();

          return {
            id: movieData.tmdbId,
            title: movieData.title,
            poster_path: movieData.poster_path ?? null,
            backdrop_path: movieData.poster_path ?? null,
            overview: movieData.overview ?? "",
            release_date: movieData.release_date ?? "",
            vote_average: movieData.vote_average ?? 0,
          } as Movie;
        }
      );

      const combined = [...managedMovies, ...tmdbMovies];

      setPopularMovies(
        combined.filter(
          (movie, index, list) =>
            list.findIndex((item) => item.id === movie.id) === index
        )
      );
    } catch (error) {
      console.error("Failed to load popular and managed movies:", error);
    }
  }

    async function loadCollectionMovies(movieIds: number[]) {
    setMoviesLoading(true);

    try {
      if (!movieIds || movieIds.length === 0) {
        setCollectionMovies([]);
        return;
      }

      const movies = await Promise.all(
        movieIds.map(async (movieId) => {
          // Negative IDs identify movies created manually by an admin.
          if (movieId < 0) {
            const managedQuery = query(
              collection(db, "managedMovies"),
              where("tmdbId", "==", movieId)
            );

            const snapshot = await getDocs(managedQuery);

            if (snapshot.empty) return null;

            const movieData = snapshot.docs[0].data();

            return {
              id: movieData.tmdbId,
              title: movieData.title,
              poster_path: movieData.poster_path ?? null,
              backdrop_path: movieData.poster_path ?? null,
              overview: movieData.overview ?? "",
              release_date: movieData.release_date ?? "",
              vote_average: movieData.vote_average ?? 0,
            } as Movie;
          }

          // Positive IDs are TMDB movies.
          const response = await fetch(`/api/movies/${movieId}`);

          if (!response.ok) return null;

          return await response.json();
        })
      );

      setCollectionMovies(
        movies.filter((movie): movie is Movie => movie !== null)
      );
    } catch (error) {
      console.error("Failed to load collection movies:", error);
    } finally {
      setMoviesLoading(false);
    }
  }

  function handleSearch(value: string) {
    setSearchQuery(value);
  }

  // Validate collection name and uniqueness
  async function validateCollectionName(name: string) {
    const trimmedName = name.trim();

    if (!trimmedName) {
      return "Collection name cannot be empty.";
    }

    if (!/^[a-zA-Z0-9 ]+$/.test(trimmedName)) {
      return "Only letters, numbers, and spaces are allowed.";
    }

    if (trimmedName.length > 50) {
      return "Collection name cannot exceed 50 characters.";
    }

    if (!user || !collectionData) {
      return "Unable to validate collection name.";
    }

    try {
      const collectionsQuery = query(
        collection(db, "collections"),
        where("userId", "==", user.uid)
      );

      const snapshot = await getDocs(collectionsQuery);

      const duplicate = snapshot.docs.some(
        (document) =>
          document.id !== collectionData.id &&
          document.data().name?.trim().toLowerCase() ===
            trimmedName.toLowerCase()
      );

      if (duplicate) {
        return "You already have a collection with this name.";
      }
    } catch (error) {
      console.error("Name validation error:", error);
      return "Unable to check collection name. Please try again.";
    }

    return "";
  }

  // Rename collection
  async function handleRenameCollection(e: React.FormEvent) {
    e.preventDefault();

    if (!user || !collectionData) return;

    setEditSaving(true);
    setEditError("");

    const trimmedName = editName.trim();

    try {
      const validationError = await validateCollectionName(trimmedName);

      if (validationError) {
        setEditError(validationError);
        setEditSaving(false);
        return;
      }

      await updateDoc(doc(db, "collections", collectionId), {
        name: trimmedName,
        updatedAt: new Date(),
      });

      // Update the page immediately without reloading
      setCollectionData((previous) =>
        previous
          ? {
              ...previous,
              name: trimmedName,
            }
          : previous
      );

      setShowEditModal(false);
      setEditName("");
      setEditError("");
    } catch (error) {
      console.error("Failed to rename collection:", error);
      setEditError("Failed to rename collection. Please try again.");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleAddMovie(movieId: number) {
    if (!user || !collectionData) return;

    if (collectionData.movieIds.includes(movieId)) {
      return;
    }

    try {
      const collectionRef = doc(db, "collections", collectionId);

      await updateDoc(collectionRef, {
        movieIds: arrayUnion(movieId),
        updatedAt: new Date(),
      });

      setCollectionData((previous) =>
        previous
          ? {
              ...previous,
              movieIds: [...previous.movieIds, movieId],
            }
          : previous
      );
    } catch (error) {
      console.error("Failed to add movie:", error);
      alert("Failed to add movie.");
    }
  }

  async function handleRemoveMovie(movieId: number) {
    if (!user || !collectionData) return;

    try {
      const collectionRef = doc(db, "collections", collectionId);

      await updateDoc(collectionRef, {
        movieIds: arrayRemove(movieId),
        updatedAt: new Date(),
      });

      setCollectionData((previous) =>
        previous
          ? {
              ...previous,
              movieIds: previous.movieIds.filter(
                (id) => id !== movieId
              ),
            }
          : previous
      );

      setCollectionMovies((previous) =>
        previous.filter((movie) => movie.id !== movieId)
      );
    } catch (error) {
      console.error("Failed to remove movie:", error);
      alert("Failed to remove movie.");
    }
  }

  if (authLoading || pageLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-white">
        <p className="animate-pulse text-zinc-400">
          Loading collection...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#09090b] px-6 py-20 text-white">
        <div className="mx-auto max-w-5xl">
          <p className="mb-6 text-red-400">{error}</p>

          <Link
            href="/collections"
            className="text-amber-400 hover:text-amber-300"
          >
            ← Back to Collections
          </Link>
        </div>
      </main>
    );
  }

  if (!collectionData) return null;

  const discoverMovies = isSearching
    ? searchResults
    : popularMovies;

  return (
    <main className="min-h-screen bg-[#09090b] px-6 py-10 text-white md:px-12">
      <div className="mx-auto max-w-7xl">
        {/* Back Button */}
        <Link
          href="/collections"
          className="mb-8 inline-block text-sm text-zinc-400 transition hover:text-white"
        >
          ← Back to Collections
        </Link>

        {/* Collection Header */}
        <div className="mb-12">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-amber-400">
            Your Collection
          </p>

          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-4xl font-black tracking-tight md:text-5xl">
                {collectionData.name}
              </h1>

              <p className="mt-3 text-zinc-400">
                {collectionData.movieIds.length}{" "}
                {collectionData.movieIds.length === 1
                  ? "movie"
                  : "movies"}{" "}
                in your collection
              </p>
            </div>

            <button
              onClick={() => {
                setEditName(collectionData.name);
                setEditError("");
                setShowEditModal(true);
              }}
              className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold transition hover:border-amber-400/40 hover:bg-amber-400/10 hover:text-amber-400"
            >
              Edit Collection
            </button>
          </div>
        </div>

                {/* Collection Movies */}
        <section className="mb-16">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-bold">
              Collection Movies
            </h2>
          </div>

          {moviesLoading ? (
            <p className="text-zinc-400">
              Loading your movies...
            </p>
          ) : collectionMovies.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center">
              <h3 className="mb-2 text-xl font-semibold">
                Your collection is empty
              </h3>

              <p className="text-zinc-400">
                Add movies from Discover Movies below.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {collectionMovies.map((movie) => (
                <div
                  key={movie.id}
                  className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900 transition hover:border-amber-400/40"
                >
                  <Link href={`/movie/${movie.id}`}>
                    <div className="aspect-[2/3] overflow-hidden bg-zinc-800">
                      {movie.poster_path ? (
                        <img
                          src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                          alt={movie.title}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex items-center justify-center text-zinc-500">
                          No Poster
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="p-3">
                    <h3 className="mb-3 line-clamp-2 text-sm font-semibold">
                      {movie.title}
                    </h3>

                    <button
                      onClick={() => handleRemoveMovie(movie.id)}
                      className="w-full rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-500/20"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Discover Movies */}
        <section>
          <div className="mb-6">
            <h2 className="mb-2 text-2xl font-bold">
              Discover Movies
            </h2>

            <p className="text-sm text-zinc-400">
              Find movies and add them to your collection.
            </p>
          </div>

          {/* Search */}
          <div className="mb-8">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search movies by title..."
              className="w-full rounded-xl border border-white/10 bg-zinc-900 px-5 py-4 text-white outline-none transition placeholder:text-zinc-500 focus:border-amber-400"
            />

            {isSearching && (
              <button
                onClick={() => handleSearch("")}
                className="mt-3 text-sm text-amber-400 hover:text-amber-300"
              >
                Clear search
              </button>
            )}
          </div>

          {/* Search Loading */}
          {searchLoading && (
            <p className="mb-6 text-zinc-400">
              Searching movies...
            </p>
          )}

          {/* Movie Results */}
          {!searchLoading && discoverMovies.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center">
              <p className="text-zinc-400">
                {isSearching
                  ? "No movies found."
                  : "No movies available."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {discoverMovies.map((movie) => {
                const alreadyAdded =
                  collectionData.movieIds.includes(movie.id);

                return (
                  <div
                    key={movie.id}
                    className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900 transition hover:border-amber-400/40"
                  >
                    <Link href={`/movie/${movie.id}`}>
                      <div className="aspect-[2/3] overflow-hidden bg-zinc-800">
                        {movie.poster_path ? (
                          <img
                            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                            alt={movie.title}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex items-center justify-center text-zinc-500">
                            No Poster
                          </div>
                        )}
                      </div>
                    </Link>

                    <div className="p-3">
                      <h3 className="mb-1 line-clamp-2 text-sm font-semibold">
                        {movie.title}
                      </h3>

                      <p className="mb-3 text-xs text-zinc-500">
                        {movie.release_date
                          ? movie.release_date.substring(0, 4)
                          : "Unknown year"}
                      </p>

                      {alreadyAdded ? (
                        <button
                          disabled
                          className="w-full cursor-not-allowed rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-500"
                        >
                          Already Added
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAddMovie(movie.id)}
                          className="w-full rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-black transition hover:bg-amber-300"
                        >
                          + Add Movie
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Rename Collection Modal */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSaving) {
              setShowEditModal(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-amber-400">
                  Edit collection
                </p>

                <h2 className="text-2xl font-bold">
                  Rename Collection
                </h2>
              </div>

              <button
                onClick={() => setShowEditModal(false)}
                disabled={editSaving}
                className="rounded-lg px-3 py-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRenameCollection}>
              <label className="mb-2 block text-sm font-medium">
                Collection name
              </label>

              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={50}
                pattern="[a-zA-Z0-9 ]+"
                autoFocus
                required
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 focus:border-amber-400/50"
              />

              <p className="mt-2 text-xs text-zinc-500">
                Letters, numbers, and spaces only. Maximum 50 characters.
              </p>

              {editError && (
                <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                  {editError}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  disabled={editSaving}
                  className="flex-1 rounded-xl border border-white/10 px-4 py-3 font-medium transition hover:bg-white/5 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={editSaving || !editName.trim()}
                  className="flex-1 rounded-xl bg-amber-400 px-4 py-3 font-semibold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {editSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}