import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from './core/session.service';
import { apiErrorMessage } from './core/api-client.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected readonly error = signal('');
  protected readonly signingOut = signal(false);

  protected async logout(): Promise<void> {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.error.set('');
    try {
      await this.session.logout();
      await this.router.navigate(['/login']);
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.signingOut.set(false);
    }
  }
}
