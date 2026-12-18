import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../core/api-client.service';
import { User } from '../../core/session.service';

@Component({
  selector: 'app-team',
  imports: [ReactiveFormsModule],
  templateUrl: './team.component.html',
  styleUrl: './team.component.scss',
})
export class TeamComponent {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly members = signal<User[]>([]);
  protected readonly loading = signal(true);
  protected readonly editing = signal(false);
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(256)]],
    role: this.fb.control<User['role']>('member', Validators.required),
  });

  constructor() {
    void this.load();
  }
  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.members.set(await firstValueFrom(this.http.get<User[]>('/api/users')));
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  protected open(): void {
    this.form.reset();
    this.error.set('');
    this.notice.set('');
    this.editing.set(true);
  }
  protected close(): void {
    this.editing.set(false);
    this.form.reset();
    this.error.set('');
  }
  protected async save(): Promise<void> {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Enter a valid name, email, and password of at least 12 characters.');
      return;
    }
    this.pending.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.http.post<User>('/api/users', this.form.getRawValue()));
      this.close();
      this.notice.set('Team member added.');
      await this.load();
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.pending.set(false);
    }
  }
}
