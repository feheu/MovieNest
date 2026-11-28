
"use client";

import { useAuth } from "@/context/AuthContext";
import { useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";

export default function AdminPage() {
  const { user, role, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        window.location.href = "/login";
      } else if (role !== "admin") {
        window.location.href = "/";
      }
    }
  }, [user, role, loading]);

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
    <main className="min-h-screen bg-[#09090b] text-white">
      <Navbar />

      <div className="mx-auto max-w-7xl px-6 py-12">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Admin Dashboard
          </h1>

          <p className="mt-2 text-zinc-400">
            Welcome to the MovieNest administration panel.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {/* Movie Management */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:border-amber-400/50">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/10 text-2xl">
              🎬
            </div>

            <h2 className="text-xl font-semibold text-amber-400">
              Movie Management
            </h2>

            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Search movies, add movies to the MovieNest managed catalog,
              and remove movies from the catalog.
            </p>

            <Link
              href="/admin/movies"
              className="mt-6 inline-flex items-center rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black transition hover:bg-amber-300"
            >
              Manage Movies →
            </Link>
          </div>

          {/* User Management */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:border-amber-400/50">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/10 text-2xl">
              👥
            </div>

            <h2 className="text-xl font-semibold text-amber-400">
              User Management
            </h2>

            <p className="mt-3 text-sm leading-6 text-zinc-400">
              View registered users, their account information,
              and administrator roles.
            </p>

            <Link
              href="/admin/users"
              className="mt-6 inline-flex items-center rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black transition hover:bg-amber-300"
            >
              Manage Users →
            </Link>
          </div>
        </div>

        {/* Admin Information */}
        <div className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
          <h2 className="text-lg font-semibold">
            Administrator Information
          </h2>

          <div className="mt-4 space-y-2 text-sm text-zinc-400">
            <p>
              <span className="text-zinc-300">Account:</span>{" "}
              {user?.displayName || "Administrator"}
            </p>

            <p>
              <span className="text-zinc-300">Email:</span>{" "}
              {user?.email}
            </p>

            <p>
              <span className="text-zinc-300">Role:</span>{" "}
              <span className="text-amber-400">Admin</span>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
