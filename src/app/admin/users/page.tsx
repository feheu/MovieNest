
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import Navbar from "@/components/Navbar";

interface ManagedUser {
  uid: string;
  name: string;
  email: string;
  role: string;
}

export default function AdminUsersPage() {
  const { user, role, loading } = useAuth();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!loading) {
      if (!user) {
        window.location.href = "/login";
      } else if (role !== "admin") {
        window.location.href = "/";
      }
    }
  }, [user, role, loading]);

  async function fetchUsers() {
    setLoadingUsers(true);
    setError("");

    try {
      const snapshot = await getDocs(collection(db, "users"));

      const result: ManagedUser[] = snapshot.docs.map((userDoc) => {
        const data = userDoc.data();

        return {
          uid: data.uid ?? userDoc.id,
          name: data.name ?? "Unknown",
          email: data.email ?? "No email",
          role: data.role ?? "user",
        };
      });

      result.sort((a, b) => a.name.localeCompare(b.name));

      setUsers(result);
    } catch (err) {
      console.error(err);
      setError("Failed to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }

  useEffect(() => {
    if (user && role === "admin") {
      fetchUsers();
    }
  }, [user, role]);

  async function changeRole(targetUser: ManagedUser) {
    if (!user) return;

    if (targetUser.uid === user.uid) {
      setError("You cannot change your own role.");
      return;
    }

    const newRole = targetUser.role === "admin" ? "user" : "admin";

    const confirmed = window.confirm(
      `Are you sure you want to change ${targetUser.name}'s role from ${targetUser.role} to ${newRole}?`
    );

    if (!confirmed) return;

    setUpdatingUid(targetUser.uid);
    setError("");
    setSuccess("");

    try {
      await updateDoc(doc(db, "users", targetUser.uid), {
        role: newRole,
      });

      setSuccess(
        `${targetUser.name}'s role has been changed to ${newRole}.`
      );

      await fetchUsers();
    } catch (err) {
      console.error(err);
      setError("Failed to update user role. Please try again.");
    } finally {
      setUpdatingUid(null);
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
    <main className="min-h-screen bg-[#09090b] text-white">
      <Navbar />

      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="mb-8">
          <a
            href="/admin"
            className="text-sm text-zinc-400 transition hover:text-amber-400"
          >
            ← Back to Admin Dashboard
          </a>

          <h1 className="mt-4 text-3xl font-bold">
            User Management
          </h1>

          <p className="mt-2 text-zinc-400">
            Manage registered users and their account roles.
          </p>
        </div>

        {/* Statistics */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">Total Users</p>
            <p className="mt-2 text-3xl font-bold">
              {users.length}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">Administrators</p>
            <p className="mt-2 text-3xl font-bold text-amber-400">
              {users.filter((item) => item.role === "admin").length}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">Regular Users</p>
            <p className="mt-2 text-3xl font-bold">
              {users.filter((item) => item.role === "user").length}
            </p>
          </div>
        </div>

        {/* Feedback */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 rounded-xl border border-emerald-900 bg-emerald-950/30 p-4 text-emerald-300">
            {success}
          </div>
        )}

        {/* User Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-800 p-5">
            <h2 className="text-lg font-semibold">
              Registered Users
            </h2>

            <button
              onClick={fetchUsers}
              disabled={loadingUsers || updatingUid !== null}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm transition hover:border-amber-400 hover:text-amber-400 disabled:opacity-50"
            >
              {loadingUsers ? "Loading..." : "Refresh"}
            </button>
          </div>

          {loadingUsers ? (
            <div className="p-10 text-center text-zinc-400">
              Loading users...
            </div>
          ) : users.length === 0 ? (
            <div className="p-10 text-center text-zinc-400">
              No users found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="border-b border-zinc-800 bg-zinc-950/50">
                  <tr>
                    <th className="px-5 py-4 text-sm font-medium text-zinc-400">
                      Name
                    </th>

                    <th className="px-5 py-4 text-sm font-medium text-zinc-400">
                      Email
                    </th>

                    <th className="px-5 py-4 text-sm font-medium text-zinc-400">
                      UID
                    </th>

                    <th className="px-5 py-4 text-sm font-medium text-zinc-400">
                      Role
                    </th>

                    <th className="px-5 py-4 text-sm font-medium text-zinc-400">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {users.map((item) => {
                    const isCurrentUser = item.uid === user?.uid;
                    const isUpdating = updatingUid === item.uid;

                    return (
                      <tr
                        key={item.uid}
                        className="border-b border-zinc-800 last:border-0 transition hover:bg-zinc-800/40"
                      >
                        <td className="px-5 py-4 font-medium">
                          {item.name}
                          {isCurrentUser && (
                            <span className="ml-2 text-xs text-zinc-500">
                              (You)
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-zinc-400">
                          {item.email}
                        </td>

                        <td className="max-w-[200px] truncate px-5 py-4 font-mono text-xs text-zinc-500">
                          {item.uid}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              item.role === "admin"
                                ? "bg-amber-400/10 text-amber-400"
                                : "bg-zinc-800 text-zinc-300"
                            }`}
                          >
                            {item.role}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          {isCurrentUser ? (
                            <span className="text-sm text-zinc-500">
                              Cannot change own role
                            </span>
                          ) : (
                            <button
                              onClick={() => changeRole(item)}
                              disabled={isUpdating || updatingUid !== null}
                              className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                item.role === "admin"
                                  ? "border border-red-900 text-red-400 hover:bg-red-950/40"
                                  : "bg-amber-400 text-black hover:bg-amber-300"
                              }`}
                            >
                              {isUpdating
                                ? "Updating..."
                                : item.role === "admin"
                                  ? "Demote"
                                  : "Promote"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
