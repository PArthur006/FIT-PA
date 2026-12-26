import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { TipoExercicio } from './exercicio.service';
import { AuthService } from './auth.service';
import { comCacheSwr, invalidarCacheSwr } from '../core/swr-cache.util';

export interface RotinaExercicioDto {
  exercicioId: number;
  series?: number | null;
  ordem: number;
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface RotinaCreateDto {
  nome: string;
  diaDaSemana?: string | null;
  exercicios: RotinaExercicioDto[];
}

export interface RotinaExercicioResponseDto {
  exercicioId: number;
  nomeExercicio: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  series?: number | null;
  ordem: number;
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface RotinaResponseDto {
  id: number;
  nome: string;
  diaDaSemana?: string | null;
  exercicios: RotinaExercicioResponseDto[];
}

export interface RotinaAdicionarExercicioDto {
  exercicioId: number;
  series?: number | null;
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class RotinaService {
  private apiUrl = `${environment.apiUrl}/Rotinas`;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private chaveRotinas(): string | null {
    const uid = this.authService.obterUsuarioId();
    return uid ? `fitpa_swr_${uid}_rotinas` : null;
  }

  private invalidarCache(): void {
    invalidarCacheSwr(this.chaveRotinas());
  }

  listarRotinas(): Observable<RotinaResponseDto[]> {
    return comCacheSwr(this.chaveRotinas(), this.http.get<RotinaResponseDto[]>(this.apiUrl));
  }

  obterRotinaPorId(id: number): Observable<RotinaResponseDto> {
    return this.http.get<RotinaResponseDto>(`${this.apiUrl}/${id}`);
  }

  criarRotina(rotina: RotinaCreateDto): Observable<{ id?: number; mensagem: string }> {
    return this.http
      .post<{ id?: number; mensagem: string }>(this.apiUrl, rotina)
      .pipe(tap(() => this.invalidarCache()));
  }

  atualizarRotina(id: number, rotina: RotinaCreateDto): Observable<{ mensagem: string }> {
    return this.http
      .put<{ mensagem: string }>(`${this.apiUrl}/${id}`, rotina)
      .pipe(tap(() => this.invalidarCache()));
  }

  deletarRotina(id: number): Observable<{ mensagem: string }> {
    return this.http
      .delete<{ mensagem: string }>(`${this.apiUrl}/${id}`)
      .pipe(tap(() => this.invalidarCache()));
  }

  adicionarExercicioARotina(
    rotinaId: number,
    payload: RotinaAdicionarExercicioDto
  ): Observable<{ mensagem: string }> {
    return this.http
      .post<{ mensagem: string }>(`${this.apiUrl}/${rotinaId}/exercicios`, payload)
      .pipe(tap(() => this.invalidarCache()));
  }
}
