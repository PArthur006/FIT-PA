import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export interface TreinoRascunho<T = unknown> {
  dataTreino: string;
  rotinaOrigemNome: string;
  exerciciosExecutados: T[];
  treinoIdAtual: number | null;
  modoEdicaoTreino: boolean;
  inicioSessaoUtc?: string | null;
  ultimaInteracaoUtc?: string | null;
  tempoDescansoSegundos?: number;
  duracaoManualMinutos?: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class TreinoDraftService {
  private readonly CHAVE_RASCUNHO = 'fitpa_treino_rascunho';
  private isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  salvar<T>(rascunho: TreinoRascunho<T>): void {
    if (!this.isBrowser) return;

    if (!rascunho.exerciciosExecutados || rascunho.exerciciosExecutados.length === 0) {
      this.limpar();
      return;
    }

    try {
      localStorage.setItem(this.CHAVE_RASCUNHO, JSON.stringify(rascunho));
    } catch (err) {
      console.error('Erro ao salvar rascunho no localStorage:', err);
    }
  }

  carregar<T>(): TreinoRascunho<T> | null {
    if (!this.isBrowser) return null;

    const raw = localStorage.getItem(this.CHAVE_RASCUNHO);
    if (!raw) return null;

    try {
      const dados = JSON.parse(raw) as TreinoRascunho<T>;
      if (!Array.isArray(dados?.exerciciosExecutados) || dados.exerciciosExecutados.length === 0) {
        this.limpar();
        return null;
      }
      return dados;
    } catch (err) {
      console.error('Erro ao restaurar rascunho:', err);
      this.limpar();
      return null;
    }
  }

  limpar(): void {
    if (this.isBrowser) {
      localStorage.removeItem(this.CHAVE_RASCUNHO);
    }
  }
}
