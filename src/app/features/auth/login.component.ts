import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiClient, apiErrorMessage } from '../../core/api-client.service';
import { SessionService } from '../../core/session.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly demo = signal(false);
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  constructor() {
    inject(ApiClient)
      .config()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (config) => this.demo.set(config.demo),
        error: () => {},
      });
  }

  protected fillDemo(role: 'admin' | 'member'): void {
    this.form.setValue({
      email: role + '@slotly.test',
      password: role === 'admin' ? 'SlotlyDemoAdmin!' : 'SlotlyDemoMember!',
    });
    void this.submit();
  }

  protected async submit(): Promise<void> {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.pending.set(true);
    this.error.set('');
    try {
      const { email, password } = this.form.getRawValue();
      await this.session.login(email, password);
      const requested = this.route.snapshot.queryParamMap.get('next') ?? '';
      await this.router.navigateByUrl(
        /^\/(schedule|resources|analytics|team)(\?|$)/.test(requested) ? requested : '/schedule',
      );
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.pending.set(false);
    }
  }
}
