import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type TipoExercicio = 'Musculacao' | 'Cardio' | 'Isometria';

export interface Exercicio {
  id: number;
  nome: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  progressaoInversa?: boolean;
  customizado?: boolean;
  tags?: string[];
}

export interface ExercicioSimilar extends Exercicio {
  tagsEmComum?: string[];
}

export interface ExercicioCreateUpdatePayload {
  nome: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  progressaoInversa: boolean;
  tags: string[];
}

@Injectable({
  providedIn: 'root',
})
export class ExercicioService {
  private apiUrl = `${environment.apiUrl}/Exercicios`;

  constructor(private http: HttpClient) {}

  listarTodos(): Observable<Exercicio[]> {
    return this.http.get<Exercicio[]>(this.apiUrl);
  }

  obterGruposMusculares(): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/grupos`);
  }

  buscarSimilares(exercicioId: number): Observable<ExercicioSimilar[]> {
    return this.http.get<ExercicioSimilar[]>(`${this.apiUrl}/${exercicioId}/similares`);
  }

  criar(payload: ExercicioCreateUpdatePayload): Observable<Exercicio> {
    return this.http.post<Exercicio>(this.apiUrl, payload);
  }

  atualizar(id: number, payload: ExercicioCreateUpdatePayload): Observable<Exercicio> {
    return this.http.put<Exercicio>(`${this.apiUrl}/${id}`, payload);
  }

  deletar(id: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/${id}`);
  }
}
