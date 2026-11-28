
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

type AuthState = {
  user: User | null;
  role: string | null;
  loading: boolean;
};

const AuthContext = createContext<AuthState>({
  user: null,
  role: null,
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeUserDocument: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      // Stop listening to the previous user's document
      if (unsubscribeUserDocument) {
        unsubscribeUserDocument();
        unsubscribeUserDocument = null;
      }

      setUser(currentUser);
      setRole(null);
      setLoading(true);

      if (!currentUser) {
        setLoading(false);
        return;
      }

      const userRef = doc(db, "users", currentUser.uid);

      // Listen for real-time role changes
      unsubscribeUserDocument = onSnapshot(
        userRef,
        (snapshot) => {
          if (snapshot.exists()) {
            setRole(snapshot.data().role ?? "user");
          } else {
            setRole("user");
          }

          setLoading(false);
        },
        (error) => {
          console.error("Error listening to user role:", error);
          setRole(null);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubscribeAuth();

      if (unsubscribeUserDocument) {
        unsubscribeUserDocument();
      }
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, role, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
