import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'member';
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly currentUser = signal<User | null>(null);
  readonly user = this.currentUser.asReadonly();
  private restored = false;
  private restoring?: Promise<User | null>;

  restore(): Promise<User | null> {
    if (this.restored) return Promise.resolve(this.user());
    return (this.restoring ??= firstValueFrom(this.http.get<User>('/api/session'))
      .then((user) => {
        this.currentUser.set(user);
        return user;
      })
      .catch(() => null)
      .finally(() => {
        this.restored = true;
        this.restoring = undefined;
      }));
  }

  async login(email: string, password: string): Promise<User> {
    const user = await firstValueFrom(this.http.post<User>('/api/login', { email, password }));
    this.currentUser.set(user);
    this.restored = true;
    return user;
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/logout', {}));
    this.currentUser.set(null);
  }

  expire(): void {
    this.currentUser.set(null);
    this.restored = true;
  }
}
