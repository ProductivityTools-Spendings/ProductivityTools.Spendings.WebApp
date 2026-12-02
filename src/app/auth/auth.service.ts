import { inject, Injectable, signal } from '@angular/core';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { FIREBASE_APP } from '../firebase/firebase.providers';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth: Auth = getAuth(inject(FIREBASE_APP));

  /** Currently signed-in user, or null. Undefined until Firebase restores the session. */
  readonly user = signal<User | null | undefined>(undefined);

  /** When the current ID token was issued (sign-in or the last refresh); null when signed out. */
  readonly tokenRefreshTime = signal<Date | null>(null);

  constructor() {
    onAuthStateChanged(this.auth, (user) => this.user.set(user));
    // fires on sign-in, sign-out and every token refresh (automatic or forced)
    onIdTokenChanged(this.auth, async (user) => {
      const issuedAt = user ? (await user.getIdTokenResult()).issuedAtTime : null;
      this.tokenRefreshTime.set(issuedAt ? new Date(issuedAt) : null);
    });
  }

  /** Resolves once Firebase has restored (or not) a persisted session, so guards don't flash the login page. */
  ready(): Promise<void> {
    return this.auth.authStateReady();
  }

  isLoggedIn(): boolean {
    return !!this.user();
  }

  async signInWithGoogle(): Promise<void> {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(this.auth, provider);
  }

  async signOut(): Promise<void> {
    await signOut(this.auth);
  }

  /** Fresh Firebase ID token (auto-refreshed by the SDK) or null when not signed in. */
  async getIdToken(): Promise<string | null> {
    const user = this.auth.currentUser;
    return user ? user.getIdToken() : null;
  }

  /** Forces a new ID token now, instead of waiting for the SDK to refresh it before expiry. */
  async refreshToken(): Promise<void> {
    await this.auth.currentUser?.getIdToken(true);
  }
}
