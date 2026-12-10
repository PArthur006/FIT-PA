import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NetworkErrorService } from './services/network-error.service';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('fitpa-web');
  mostrarNavbar = true;

  constructor(
    private router: Router,
    public networkErrorService: NetworkErrorService,
    private themeService: ThemeService
  ) {

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      const url = event.urlAfterRedirects || event.url;
      const rotasPublicas = ['/login', '/registrar', '/esqueci-senha', '/redefinir-senha'];
      this.mostrarNavbar = !rotasPublicas.some((rota) => url.startsWith(rota));
    });
  }
}
