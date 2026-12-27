import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { comCacheSwr, invalidarCacheSwr, invalidarCacheSwrPorPrefixo } from '../core/swr-cache.util';

export interface TransacaoCreditoItem {
  id: number;
  quantidade: number;
  tipo: 'TreinoConcluido' | 'NovoPR' | 'MetaSemanal' | 'CompraProtetor' | 'UsoProtetor' | string;
  descricao: string;
  criadoEmUtc: string;
}

export interface GamificacaoResumo {
  saldoCreditos: number;
  protetoresSequencia: number;
  maxProtetores: number;
  custoProtetor: number;
  sequenciaSemanasAtual: number;
  recordeSemanas: number;
  treinosSemanaAtual: number;
  metaSemanal: number;
  semanaAtualConcluida: boolean;
  protetorUsadoNaUltimaSemana: boolean;
  semanasProtegidas: string[];
  ultimasTransacoes: TransacaoCreditoItem[];
}

export interface ComprarProtetorResponse {
  mensagem: string;
  saldoCreditos: number;
  protetoresSequencia: number;
  maxProtetores: number;
}

@Injectable({
  providedIn: 'root',
})
export class GamificacaoService {
  private readonly apiUrl = `${environment.apiUrl}/Gamificacao`;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private chaveResumo(): string | null {
    const uid = this.authService.obterUsuarioId();
    return uid ? `fitpa_swr_${uid}_gamificacao_resumo` : null;
  }

  invalidarCache(): void {
    const uid = this.authService.obterUsuarioId();
    invalidarCacheSwr(this.chaveResumo());
    if (uid) {
      invalidarCacheSwrPorPrefixo(`fitpa_swr_${uid}_metricas_historico_`);
    }
  }

  obterResumo(): Observable<GamificacaoResumo> {
    return comCacheSwr(
      this.chaveResumo(),
      this.http.get<GamificacaoResumo>(`${this.apiUrl}/resumo`)
    );
  }

  comprarProtetor(): Observable<ComprarProtetorResponse> {
    return this.http
      .post<ComprarProtetorResponse>(`${this.apiUrl}/comprar-protetor`, {})
      .pipe(tap(() => this.invalidarCache()));
  }
}
