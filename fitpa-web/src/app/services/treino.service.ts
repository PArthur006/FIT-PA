import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { TipoExercicio } from './exercicio.service';

export interface TreinoSerieDto {
  repeticoes: number;
  peso: number;
}

export interface TreinoExercicioDto {
  exercicioId: number;
  series?: TreinoSerieDto[];
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface TreinoCreateDto {
  data: string;
  exerciciosExecutados: TreinoExercicioDto[];
}

export interface TreinoExercicioResponseDto {
  exercicioId: number;
  nomeExercicio: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  ordem: number;
  series: TreinoSerieDto[];
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface TreinoResponseDto {
  id: number;
  data: string;
  exerciciosExecutados: TreinoExercicioResponseDto[];
}

@Injectable({ providedIn: 'root' })
export class TreinoService {
  private apiUrl = `${environment.apiUrl}/Treinos`;

  constructor(private http: HttpClient) {}

  obterTreinoPorData(data: string): Observable<TreinoResponseDto | null> {
    return this.http.get<TreinoResponseDto | null>(`${this.apiUrl}/data/${data}`);
  }

  registrarTreino(treino: TreinoCreateDto): Observable<{ mensagem: string; treinoId: number }> {
    return this.http.post<{ mensagem: string; treinoId: number }>(this.apiUrl, treino);
  }

  atualizarTreino(id: number, treino: TreinoCreateDto): Observable<{ mensagem: string; treinoId: number }> {
    return this.http.put<{ mensagem: string; treinoId: number }>(`${this.apiUrl}/${id}`, treino);
  }

  deletarTreino(id: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/${id}`);
  }
}
