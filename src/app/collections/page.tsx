
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  doc,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";

interface MovieCollection {
  id: string;
  name: string;
  userId: string;
  movieIds: number[];
  createdAt?: unknown;
}

interface MoviePreview {
  id: number;
  poster_path: string | null;
  title: string;
}

export default function CollectionsPage() {
  const { user, loading } = useAuth();

  const [collections, setCollections] = useState<MovieCollection[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pageLoading, setPageLoading] = useState(true);

  const [moviePreviews, setMoviePreviews] = useState<
    Record<string, MoviePreview[]>
  >({});

  // Rename state
  const [editingCollection, setEditingCollection] =
    useState<MovieCollection | null>(null);
  const [editName, setEditName] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    if (loading) return;

    if (!user) {
      setCollections([]);
      setPageLoading(false);
      return;
    }

    const collectionsQuery = query(
      collection(db, "collections"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(
      collectionsQuery,
      (snapshot) => {
        const data = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        })) as MovieCollection[];

        setCollections(data);
        setPageLoading(false);
      },
      (err) => {
        console.error("Failed to load collections:", err);
        setError("Failed to load your collections.");
        setPageLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, loading]);

  // Fetch poster previews
  useEffect(() => {
    async function fetchPreviews() {
      const results: Record<string, MoviePreview[]> = {};

      await Promise.all(
        collections
          .filter((item) => item.movieIds?.length > 0)
          .map(async (item) => {
            const movieIds = item.movieIds.slice(0, 4);

            const movies = await Promise.all(
              movieIds.map(async (movieId) => {
                try {
                  const response = await fetch(`/api/movies/${movieId}`);

                  if (!response.ok) return null;

                  const movie = await response.json();

                  return {
                    id: movie.id,
                    poster_path: movie.poster_path,
                    title: movie.title,
                  } as MoviePreview;
                } catch {
                  return null;
                }
              })
            );

            results[item.id] = movies.filter(
              (movie): movie is MoviePreview => movie !== null
            );
          })
      );

      setMoviePreviews(results);
    }

    fetchPreviews();
  }, [collections]);

function validateCollectionName(name: string, excludeId?: string) {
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

  const duplicate = collections.some(
    (item) =>
      item.id !== excludeId &&
      item.name.trim().toLowerCase() === trimmedName.toLowerCase()
  );

  if (duplicate) {
    return "A collection with this name already exists.";
  }

  return "";
}

  // Create collection
  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault();

    if (!user) {
      setError("Please log in to create a collection.");
      return;
    }

        const trimmedName = collectionName.trim();
        const validationError = validateCollectionName(trimmedName);

        if (validationError) {
        setError(validationError);
        return;
        }
    setSaving(true);
    setError("");

    try {
      await addDoc(collection(db, "collections"), {
        name: trimmedName,
        userId: user.uid,
        movieIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setCollectionName("");
      setShowModal(false);
    } catch (err) {
      console.error("Failed to create collection:", err);
      setError("Failed to create collection. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Rename collection
  async function handleRenameCollection(e: React.FormEvent) {
    e.preventDefault();

    if (!editingCollection || !user) return;

    const trimmedName = editName.trim();
    const validationError = validateCollectionName(
    trimmedName,
    editingCollection.id
    );

    if (validationError) {
    setEditError(validationError);
    return;
    }

    setEditSaving(true);
    setEditError("");

    try {
      await updateDoc(doc(db, "collections", editingCollection.id), {
        name: trimmedName,
        updatedAt: serverTimestamp(),
      });

      setEditingCollection(null);
      setEditName("");
    } catch (err) {
      console.error("Failed to rename collection:", err);
      setEditError("Failed to rename collection. Please try again.");
    } finally {
      setEditSaving(false);
    }
  }

  // Delete collection
  async function handleDeleteCollection(
    collectionId: string,
    name: string
  ) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${name}"? This action cannot be undone.`
    );

    if (!confirmed || !user) return;

    try {
      await deleteDoc(doc(db, "collections", collectionId));
    } catch (error) {
      console.error("Failed to delete collection:", error);
      alert("Failed to delete collection. Please try again.");
    }
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <Navbar />

      <section className="mx-auto max-w-7xl px-6 py-16 md:px-12">
        {/* Header */}
        <div className="mb-12">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-amber-400">
            Your personal library
          </p>

          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-4xl font-black tracking-tight md:text-5xl">
                My Collections
              </h1>

              <p className="mt-4 max-w-xl text-zinc-400">
                Organize your favorite movies into collections that match your
                taste, mood, or imagination.
              </p>
            </div>

            <button
              onClick={() => {
                setError("");
                setCollectionName("");
                setShowModal(true);
              }}
              className="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black transition hover:bg-amber-300"
            >
              + Create Collection
            </button>
          </div>
        </div>

        {error && !showModal && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading || pageLoading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <p className="text-zinc-400">Loading collections...</p>
          </div>
        ) : !user ? (
          /* Logged out */
          <div className="flex min-h-[350px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-zinc-900/30 px-6 text-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/10 text-4xl">
              🔒
            </div>

            <h2 className="text-2xl font-bold">
              Sign in to view your collections
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-zinc-400">
              Your movie collections are saved to your account.
            </p>

            <Link
              href="/login"
              className="mt-8 rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-black transition hover:bg-amber-300"
            >
              Sign In
            </Link>
          </div>
        ) : collections.length === 0 ? (
          /* Empty */
          <div className="flex min-h-[350px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-zinc-900/30 px-6 text-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/10 text-4xl">
              🎬
            </div>

            <h2 className="text-2xl font-bold">
              Your collection journey starts here
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-zinc-400">
              You haven't created any collections yet. Start building your own
              movie library and organize the films you love.
            </p>

            <Link
              href="/"
              className="mt-8 rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold transition hover:bg-white/5"
            >
              Explore Movies
            </Link>
          </div>
        ) : (
          /* Collection Cards */
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((item) => {
              const previews = moviePreviews[item.id] || [];
              const movieCount = item.movieIds?.length ?? 0;

              return (
                <div
                  key={item.id}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/50 transition duration-300 hover:-translate-y-1 hover:border-amber-400/30 hover:bg-zinc-900 hover:shadow-xl hover:shadow-amber-400/5"
                >
                  <Link href={`/collections/${item.id}`} className="block">
                    {/* Poster Preview */}
                    <div className="relative flex h-48 items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-800 to-zinc-950">
                      {previews.length > 0 ? (
                        <div className="flex h-full w-full justify-center gap-2 px-4 py-4">
                          {previews.map((movie) => (
                            <div
                              key={movie.id}
                              className="relative h-full min-w-0 flex-1 overflow-hidden rounded-lg transition duration-300 group-hover:scale-[1.03]"
                            >
                              {movie.poster_path ? (
                                <img
                                  src={`https://image.tmdb.org/t/p/w342${movie.poster_path}`}
                                  alt={movie.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center bg-zinc-800 text-xs text-zinc-500">
                                  No poster
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-zinc-600">
                          <span className="text-5xl">🎬</span>
                          <span className="mt-3 text-xs uppercase tracking-widest">
                            {movieCount === 0
                              ? "Empty collection"
                              : "Loading posters"}
                          </span>
                        </div>
                      )}

                      {/* Count */}
                      <div className="absolute right-4 top-4 rounded-full border border-white/10 bg-black/70 px-3 py-1 text-xs font-semibold backdrop-blur-md">
                        {movieCount} {movieCount === 1 ? "movie" : "movies"}
                      </div>

                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    </div>

                    {/* Collection Info */}
                    <div className="p-5">
                      <h2 className="truncate text-xl font-bold transition group-hover:text-amber-400">
                        {item.name}
                      </h2>

                      <p className="mt-2 text-sm text-zinc-400">
                        {movieCount === 0
                          ? "Start adding movies to this collection"
                          : `${movieCount} ${
                              movieCount === 1 ? "movie" : "movies"
                            } in your collection`}
                      </p>

                      <p className="mt-4 text-sm font-medium text-amber-400 transition group-hover:text-amber-300">
                        View collection →
                      </p>
                    </div>
                  </Link>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between border-t border-white/10 px-5 py-4">
                    <span className="text-xs text-zinc-500">
                      MovieNest Library
                    </span>

                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingCollection(item);
                          setEditName(item.name);
                          setEditError("");
                        }}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-amber-400/40 hover:bg-amber-400/10 hover:text-amber-400"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() =>
                          handleDeleteCollection(item.id, item.name)
                        }
                        className="rounded-lg border border-red-500/20 px-3 py-2 text-xs font-medium text-red-400 transition hover:border-red-500/40 hover:bg-red-500/10"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-zinc-500">
        Your movies. Your collections. Your nest.
      </footer>

      {/* Create Collection Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setShowModal(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-amber-400">
                  New collection
                </p>

                <h2 className="text-2xl font-bold">Create Collection</h2>
              </div>

              <button
                onClick={() => setShowModal(false)}
                disabled={saving}
                className="rounded-lg px-3 py-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCollection}>
              <label className="mb-2 block text-sm font-medium">
                Collection name
              </label>

              <input
                type="text"
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                placeholder="e.g. Marvel Movies, Horror Favorites..."
                maxLength={50}
                pattern="[a-zA-Z0-9 ]+"
                autoFocus
                required
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 focus:border-amber-400/50"
              />

              <p className="mt-2 text-xs text-zinc-500">
                Maximum 50 characters.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                  {error}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                  className="flex-1 rounded-xl border border-white/10 px-4 py-3 font-medium transition hover:bg-white/5 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || !collectionName.trim()}
                  className="flex-1 rounded-xl bg-amber-400 px-4 py-3 font-semibold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Collection Modal */}
      {editingCollection && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSaving) {
              setEditingCollection(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-amber-400">
                  Edit collection
                </p>

                <h2 className="text-2xl font-bold">Rename Collection</h2>
              </div>

              <button
                onClick={() => setEditingCollection(null)}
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
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none transition focus:border-amber-400/50"
              />

              <p className="mt-2 text-xs text-zinc-500">
                Maximum 50 characters.
              </p>

              {editError && (
                <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                  {editError}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCollection(null)}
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
