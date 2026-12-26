import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs/operators';
import { NetworkErrorService } from './services/network-error.service';
import { ThemeService } from './services/theme.service';
import { PwaUpdateService } from './services/pwa-update.service';
import { OfflineSyncService } from './services/offline-sync.service';
import { ColdStartService } from './services/cold-start.service';
import { TabSwipeNavDirective } from './directives/tab-swipe-nav.directive';
import { FeedbackModalComponent } from './components/feedback-modal/feedback-modal.component';

@Component({
  selector: 'app-root',
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TabSwipeNavDirective,
    FeedbackModalComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('fitpa-web');
  readonly mostrarNavbar = signal(true);
  readonly rotaAtual = signal('/novo-treino');

  private readonly abasPrincipais = [
    '/novo-treino',
    '/rotinas',
    '/evolucao',
    '/perfil',
  ];

  constructor(
    private router: Router,
    private activatedRoute: ActivatedRoute,
    public networkErrorService: NetworkErrorService,
    private themeService: ThemeService,
    public pwaUpdateService: PwaUpdateService,
    public offlineSyncService: OfflineSyncService,
    public coldStartService: ColdStartService
  ) {
    this.atualizarEstadoRota(this.router.url);

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.atualizarEstadoRota(event.urlAfterRedirects || event.url);
      });
  }

  private atualizarEstadoRota(urlCompleta: string): void {
    const urlLimpa = (urlCompleta || '/novo-treino').split('?')[0];
    this.rotaAtual.set(urlLimpa);

    let rota = this.activatedRoute;
    while (rota.firstChild) {
      rota = rota.firstChild;
    }

    const ocultarPorData = Boolean(rota.snapshot.data?.['hideBottomBar']);
    const rotasOcultasFallback = [
      '/login',
      '/registrar',
      '/esqueci-senha',
      '/redefinir-senha',
      '/nova-rotina',
      '/editar-rotina',
    ];
    const ocultarPorUrl = rotasOcultasFallback.some((prefixo) => urlLimpa.startsWith(prefixo));

    this.mostrarNavbar.set(!(ocultarPorData || ocultarPorUrl));
  }

  navegarAbaPorSwipe(direcao: 1 | -1): void {
    if (!this.mostrarNavbar()) return;

    const indiceAtual = this.abasPrincipais.indexOf(this.rotaAtual());
    if (indiceAtual === -1) return;

    const proximoIndice = indiceAtual + direcao;
    if (proximoIndice < 0 || proximoIndice >= this.abasPrincipais.length) return;

    this.router.navigate([this.abasPrincipais[proximoIndice]]);
  }
}
