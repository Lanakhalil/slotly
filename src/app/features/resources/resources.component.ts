import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiClient, apiErrorMessage } from '../../core/api-client.service';
import { SessionService } from '../../core/session.service';
import { Resource } from '../schedule/schedule.model';

@Component({
  selector: 'app-resources',
  imports: [ReactiveFormsModule],
  templateUrl: './resources.component.html',
  styleUrl: './resources.component.scss',
})
export class ResourcesComponent {
  private readonly api = inject(ApiClient);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly session = inject(SessionService);
  protected readonly resources = signal<Resource[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly pending = signal(false);
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    description: ['', Validators.maxLength(200)],
    capacity: [4, [Validators.required, Validators.min(1), Validators.max(500)]],
    active: [true],
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    void this.load();
    this.api
      .changes()
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => void this.load());
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.resources.set(await firstValueFrom(this.api.resources()));
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
  protected open(resource?: Resource): void {
    if (this.session.user()?.role !== 'admin') return;
    this.form.reset(
      resource
        ? {
            name: resource.name,
            description: resource.description,
            capacity: resource.capacity,
            active: resource.active,
          }
        : { name: '', description: '', capacity: 4, active: true },
    );
    this.editingId.set(resource?.id ?? null);
    this.notice.set('');
    this.error.set('');
    this.editing.set(true);
  }
  protected close(): void {
    this.editing.set(false);
    this.error.set('');
  }
  protected async save(): Promise<void> {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Enter a valid space name and capacity.');
      return;
    }
    const input = this.form.getRawValue();
    if (!input.name.trim() || !Number.isInteger(input.capacity)) {
      this.error.set('Enter a space name and a whole number for capacity.');
      return;
    }
    this.pending.set(true);
    this.error.set('');
    try {
      const id = this.editingId();
      await firstValueFrom(
        id ? this.api.updateResource(id, input) : this.api.createResource(input),
      );
      this.editing.set(false);
      this.notice.set(id ? 'Space updated.' : 'Space created.');
      await this.load();
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.pending.set(false);
    }
  }
}
