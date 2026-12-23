import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NetworkErrorService } from './services/network-error.service';
import { ThemeService } from './services/theme.service';
import { PwaUpdateService } from './services/pwa-update.service';
import { OfflineSyncService } from './services/offline-sync.service';
import { routeTransitionAnimations } from './animations/route.animations';
import { TabSwipeNavDirective } from './directives/tab-swipe-nav.directive';
import { FeedbackModalComponent } from './components/feedback-modal/feedback-modal.component';

@Component({
  selector: 'app-root',
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, TabSwipeNavDirective, FeedbackModalComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  animations: [routeTransitionAnimations],
})
export class App {
  protected readonly title = signal('fitpa-web');
  mostrarNavbar = true;
  rotaAtual = '/novo-treino';

  private readonly abasPrincipais = [
    '/pesagem',
    '/exercicios',
    '/novo-treino',
    '/lista-rotinas',
    '/perfil',
  ];

  constructor(
    private router: Router,
    public networkErrorService: NetworkErrorService,
    private themeService: ThemeService,
    public pwaUpdateService: PwaUpdateService,
    public offlineSyncService: OfflineSyncService
  ) {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      const url = (event.urlAfterRedirects || event.url).split('?')[0];
      this.rotaAtual = url;
      const rotasPublicas = ['/login', '/registrar', '/esqueci-senha', '/redefinir-senha'];
      this.mostrarNavbar = !rotasPublicas.some((rota) => url.startsWith(rota));
    });
  }

  prepararRota(outlet: RouterOutlet): string | number {
    return outlet?.activatedRouteData?.['animation'] ?? '';
  }

  navegarAbaPorSwipe(direcao: 1 | -1): void {
    if (!this.mostrarNavbar) return;

    const indiceAtual = this.abasPrincipais.indexOf(this.rotaAtual);
    if (indiceAtual === -1) return;

    const proximoIndice = indiceAtual + direcao;
    if (proximoIndice < 0 || proximoIndice >= this.abasPrincipais.length) return;

    this.router.navigate([this.abasPrincipais[proximoIndice]]);
  }
}
