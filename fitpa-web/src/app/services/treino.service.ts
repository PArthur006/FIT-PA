import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { TipoExercicio } from './exercicio.service';
import { AuthService } from './auth.service';
import { comCacheSwr, invalidarCacheSwr, invalidarCacheSwrPorPrefixo } from '../core/swr-cache.util';
import { obterDataLocalYMD } from '../core/date-utils';

export type TipoSerie = 'Trabalho' | 'Aquecimento' | 'DropSet' | 'Falha';

export interface TreinoSerieDto {
  repeticoes: number;
  peso: number;
  duracaoSegundos?: number | null;
  nota?: string | null;
  tipoSerie?: TipoSerie;
  rpe?: number | null;
  concluida?: boolean;
}

export interface TreinoExercicioDto {
  exercicioId: number;
  series?: TreinoSerieDto[];
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface TreinoCreateDto {
  operationId?: string;
  data: string;
  duracaoTotalSegundos?: number | null;
  tempoDescansoSegundos?: number | null;
  exerciciosExecutados: TreinoExercicioDto[];
}

export interface TreinoExercicioResponseDto {
  exercicioId: number;
  nomeExercicio: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  progressaoInversa?: boolean;
  midiaUrls?: string[];
  instrucoes?: string[];
  ordem: number;
  series: TreinoSerieDto[];
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface TreinoResponseDto {
  id: number;
  data: string;
  duracaoTotalSegundos?: number | null;
  tempoDescansoSegundos?: number | null;
  exerciciosExecutados: TreinoExercicioResponseDto[];
}

export interface UltimaExecucaoExercicioDto {
  exercicioId: number;
  data: string; // YYYY-MM-DD
  pesoDestaque: number;
  repeticoesDestaque: number;
  duracaoSegundosDestaque?: number | null;
  series: TreinoSerieDto[];
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface NovoPrDetectadoDto {
  exercicioId: number;
  nomeExercicio: string;
  cargaAnteriorKg?: number | null;
  novaCargaKg: number;
  diferencaKg: number;
  progressaoInversa: boolean;
}

export interface EventoCreditoGanhoDto {
  tipo: string;
  quantidade: number;
  descricao: string;
}

export interface CreditosGanhosTreinoDto {
  total: number;
  saldoAtual: number;
  eventos: EventoCreditoGanhoDto[];
}

export interface TreinoSalvoResponseDto {
  mensagem: string;
  treinoId: number;
  novosPrs?: NovoPrDetectadoDto[];
  creditosGanhos?: CreditosGanhosTreinoDto | null;
}

@Injectable({ providedIn: 'root' })
export class TreinoService {
  private apiUrl = `${environment.apiUrl}/Treinos`;
  private dataTreinoSelecionada: string = this.obterHojeIso();

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private invalidarCacheTreinoEMetricas(): void {
    const uid = this.authService.obterUsuarioId();
    if (!uid) return;
    invalidarCacheSwrPorPrefixo(`fitpa_swr_${uid}_treino_data_`);
    invalidarCacheSwr(`fitpa_swr_${uid}_ultimas_execucoes`);
    invalidarCacheSwrPorPrefixo(`fitpa_swr_${uid}_metricas_historico_`);
    invalidarCacheSwr(`fitpa_swr_${uid}_metricas_recuperacao_muscular`);
    invalidarCacheSwr(`fitpa_swr_${uid}_metricas_exercicios_praticados`);
    invalidarCacheSwrPorPrefixo(`fitpa_swr_${uid}_metricas_volume_semanal_`);
    invalidarCacheSwr(`fitpa_swr_${uid}_gamificacao_resumo`);
  }

  obterHojeIso(data: Date = new Date()): string {
    return obterDataLocalYMD(data);
  }

  obterDataSelecionada(): string {
    return this.dataTreinoSelecionada || this.obterHojeIso();
  }

  definirDataSelecionada(dataIso: string): void {
    if (dataIso) {
      this.dataTreinoSelecionada = dataIso;
    }
  }

  obterTreinoPorData(data: string): Observable<TreinoResponseDto | null> {
    const uid = this.authService.obterUsuarioId();
    const chave = uid && data ? `fitpa_swr_${uid}_treino_data_${data}` : null;
    return comCacheSwr(chave, this.http.get<TreinoResponseDto | null>(`${this.apiUrl}/data/${data}`));
  }

  obterUltimoTreino(): Observable<TreinoResponseDto | null> {
    return this.http.get<TreinoResponseDto | null>(`${this.apiUrl}/ultimo`);
  }

  obterUltimasExecucoes(excluirTreinoId?: number | null): Observable<UltimaExecucaoExercicioDto[]> {
    const query = excluirTreinoId ? `?excluirTreinoId=${excluirTreinoId}` : '';
    const req$ = this.http.get<UltimaExecucaoExercicioDto[]>(`${this.apiUrl}/ultimas-execucoes${query}`);
    if (excluirTreinoId) {
      return req$;
    }
    const uid = this.authService.obterUsuarioId();
    const chave = uid ? `fitpa_swr_${uid}_ultimas_execucoes` : null;
    return comCacheSwr(chave, req$);
  }

  registrarTreino(treino: TreinoCreateDto): Observable<TreinoSalvoResponseDto> {
    return this.http
      .post<TreinoSalvoResponseDto>(this.apiUrl, treino)
      .pipe(tap(() => this.invalidarCacheTreinoEMetricas()));
  }

  atualizarTreino(id: number, treino: TreinoCreateDto): Observable<TreinoSalvoResponseDto> {
    return this.http
      .put<TreinoSalvoResponseDto>(`${this.apiUrl}/${id}`, treino)
      .pipe(tap(() => this.invalidarCacheTreinoEMetricas()));
  }

  deletarTreino(id: number): Observable<{ mensagem: string }> {
    return this.http
      .delete<{ mensagem: string }>(`${this.apiUrl}/${id}`)
      .pipe(tap(() => this.invalidarCacheTreinoEMetricas()));
  }
}
