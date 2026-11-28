"use client";

import Link from "next/link";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

export default function Navbar() {
  const { user, role, loading } = useAuth();

  async function handleLogout() {
    try {
      await signOut(auth);
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-zinc-800 bg-[#09090b]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        {/* Logo */}
        <Link href="/" className="text-2xl font-bold tracking-tight">
          <span className="text-amber-400">Movie</span>
          <span className="text-white">Nest</span>
        </Link>

        {/* Navigation */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="text-sm text-zinc-300 transition hover:text-amber-400"
          >
            Home
          </Link>

          <Link
            href="/collections"
            className="text-sm text-zinc-300 transition hover:text-amber-400"
          >
            Collections
          </Link>

          {!loading && role === "admin" && (
            <Link
              href="/admin"
              className="text-sm font-medium text-amber-400 transition hover:text-amber-300"
            >
              Admin
            </Link>
          )}

          {!loading && user ? (
            <div className="flex items-center gap-4">
              <span className="hidden text-sm text-zinc-400 sm:block">
                {user.displayName || user.email}
              </span>

              <button
                onClick={handleLogout}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition hover:border-red-400 hover:text-red-400"
              >
                Logout
              </button>
            </div>
          ) : !loading ? (
            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="text-sm text-zinc-300 transition hover:text-amber-400"
              >
                Login
              </Link>

              <Link
                href="/register"
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-300"
              >
                Register
              </Link>
            </div>
          ) : (
            <div className="h-8 w-20 animate-pulse rounded-lg bg-zinc-800" />
          )}
        </div>
      </div>
    </nav>
  );
}