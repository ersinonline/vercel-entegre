import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../lib/firebase';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { User, Company, AuthContextType } from '../types';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          const baseUser: User = {
            id: firebaseUser.uid,
            email: firebaseUser.email || '',
            full_name: firebaseUser.displayName || undefined,
          };
          setUser(baseUser);

          const memberRef = doc(db, 'users', firebaseUser.uid);
          const memberSnap = await getDoc(memberRef);

          if (memberSnap.exists()) {
            const memberData = memberSnap.data() as any;
            if (memberData.companyId) {
              const companyRef = doc(db, 'companies', memberData.companyId);
              const companySnap = await getDoc(companyRef);
              if (companySnap.exists()) {
                const companyData = companySnap.data() as any;
                setCompany({
                  id: companySnap.id,
                  name: companyData.name,
                  owner_id: companyData.ownerUid,
                  created_at: companyData.createdAt,
                  updated_at: companyData.updatedAt,
                });
              }
            }
          }
        } else {
          setUser(null);
          setCompany(null);
        }
      } catch (error) {
        console.error('Auth state error:', error);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, companyName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;

    const companyRef = await addDoc(collection(db, 'companies'), {
      name: companyName,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', uid), {
      email,
      full_name: '',
      companyId: companyRef.id,
      role: 'owner',
      createdAt: serverTimestamp(),
    });

    setCompany({
      id: companyRef.id,
      name: companyName,
      owner_id: uid,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setCompany(null);
  };

  const createCompany = async (companyName: string) => {
    if (!user) throw new Error('No user');
    const companyRef = await addDoc(collection(db, 'companies'), {
      name: companyName,
      ownerUid: user.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', user.id), {
      email: user.email,
      full_name: user.full_name || '',
      companyId: companyRef.id,
      role: 'owner',
      createdAt: serverTimestamp(),
    });
    setCompany({
      id: companyRef.id,
      name: companyName,
      owner_id: user.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  };

  return (
    <AuthContext.Provider value={{ user, company, loading, signUp, signIn, signOut, createCompany }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
