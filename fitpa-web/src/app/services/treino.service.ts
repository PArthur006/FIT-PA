import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { TipoExercicio } from './exercicio.service';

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

export interface TreinoSalvoResponseDto {
  mensagem: string;
  treinoId: number;
  novosPrs?: NovoPrDetectadoDto[];
}

@Injectable({ providedIn: 'root' })
export class TreinoService {
  private apiUrl = `${environment.apiUrl}/Treinos`;
  private dataTreinoSelecionada: string = this.obterHojeIso();

  constructor(private http: HttpClient) {}

  obterHojeIso(data: Date = new Date()): string {
    const offset = data.getTimezoneOffset();
    const dataLocal = new Date(data.getTime() - offset * 60 * 1000);
    return dataLocal.toISOString().split('T')[0];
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
    return this.http.get<TreinoResponseDto | null>(`${this.apiUrl}/data/${data}`);
  }

  obterUltimoTreino(): Observable<TreinoResponseDto | null> {
    return this.http.get<TreinoResponseDto | null>(`${this.apiUrl}/ultimo`);
  }

  obterUltimasExecucoes(excluirTreinoId?: number | null): Observable<UltimaExecucaoExercicioDto[]> {
    const query = excluirTreinoId ? `?excluirTreinoId=${excluirTreinoId}` : '';
    return this.http.get<UltimaExecucaoExercicioDto[]>(`${this.apiUrl}/ultimas-execucoes${query}`);
  }

  registrarTreino(treino: TreinoCreateDto): Observable<TreinoSalvoResponseDto> {
    return this.http.post<TreinoSalvoResponseDto>(this.apiUrl, treino);
  }

  atualizarTreino(id: number, treino: TreinoCreateDto): Observable<TreinoSalvoResponseDto> {
    return this.http.put<TreinoSalvoResponseDto>(`${this.apiUrl}/${id}`, treino);
  }

  deletarTreino(id: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/${id}`);
  }
}
