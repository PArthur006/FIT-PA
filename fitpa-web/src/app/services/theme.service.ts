import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from './auth.service';

export type ThemePreference = 'light' | 'dark' | 'system';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly STORAGE_KEY = 'fitpa_theme_preference';
  private readonly LEGACY_STORAGE_KEY = 'fitpa_tema';
  private isBrowser: boolean;

  private temaSubject = new BehaviorSubject<ThemePreference>('system');
  readonly tema$ = this.temaSubject.asObservable();

  private temaEfetivoSubject = new BehaviorSubject<'dark' | 'light'>('dark');
  readonly temaEfetivo$ = this.temaEfetivoSubject.asObservable();

  get isEscuroAtivo(): boolean {
    return this.temaEfetivoSubject.value === 'dark';
  }

  salvandoNoServidor = false;

  constructor(
    @Inject(PLATFORM_ID) platformId: Object,
    private authService: AuthService
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      const temaSalvo = this.lerPreferenciaLocal();
      this.temaSubject.next(temaSalvo);
      this.aplicarTema(temaSalvo);
      this.registrarListenerSistema();
    }
  }

  get temaAtual(): ThemePreference {
    return this.temaSubject.value;
  }

  setTema(tema: ThemePreference, persistirNoServidor: boolean = true): void {
    const temaValido = this.normalizarTema(tema);
    this.temaSubject.next(temaValido);

    if (this.isBrowser) {
      try {
        localStorage.setItem(this.STORAGE_KEY, temaValido);
        localStorage.removeItem(this.LEGACY_STORAGE_KEY);
      } catch {
        // Ignora erro de quota/privacidade do navegador
      }
      this.aplicarTema(temaValido);
    }

    if (persistirNoServidor && this.authService.estaLogado()) {
      this.salvandoNoServidor = true;
      this.authService.atualizarTema(temaValido).subscribe({
        next: () => {
          this.salvandoNoServidor = false;
        },
        error: () => {
          this.salvandoNoServidor = false;
        },
      });
    }
  }

  aplicarTemaLocal(tema: ThemePreference): void {
    this.setTema(tema, false);
  }

  private lerPreferenciaLocal(): ThemePreference {
    try {
      const salvo = localStorage.getItem(this.STORAGE_KEY) ?? localStorage.getItem(this.LEGACY_STORAGE_KEY);
      return this.normalizarTema(salvo);
    } catch {
      return 'system';
    }
  }

  private normalizarTema(valor: string | null | undefined): ThemePreference {
    if (valor === 'light' || valor === 'dark' || valor === 'system') {
      return valor;
    }
    return 'system';
  }

  private aplicarTema(tema: ThemePreference): void {
    if (!this.isBrowser) return;

    let usarEscuro = false;
    if (tema === 'dark') {
      usarEscuro = true;
    } else if (tema === 'light') {
      usarEscuro = false;
    } else {
      usarEscuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    this.atualizarDom(usarEscuro);
  }

  private registrarListenerSistema(): void {
    if (!this.isBrowser || typeof window.matchMedia !== 'function') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', (e: MediaQueryListEvent) => {
      if (this.temaAtual === 'system') {
        this.atualizarDom(e.matches);
      }
    });
  }

  private atualizarDom(usarEscuro: boolean): void {
    this.temaEfetivoSubject.next(usarEscuro ? 'dark' : 'light');

    const root = document.documentElement;
    if (usarEscuro) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', usarEscuro ? '#0A0A0A' : '#F3F4F6');
    }
  }
}
