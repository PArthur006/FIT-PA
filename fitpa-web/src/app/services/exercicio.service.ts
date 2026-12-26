import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { comCacheSwr, invalidarCacheSwr } from '../core/swr-cache.util';

export type TipoExercicio = 'Musculacao' | 'Cardio' | 'Isometria';

export interface Exercicio {
  id: number;
  nome: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  progressaoInversa?: boolean;
  customizado?: boolean;
  tags?: string[];
  midiaUrls?: string[];
  instrucoes?: string[];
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
  midiaUrls?: string[];
  instrucoes?: string[];
}

@Injectable({
  providedIn: 'root',
})
export class ExercicioService {
  private apiUrl = `${environment.apiUrl}/Exercicios`;

  // Cache em memória de sessão (shareReplay) isolado por usuarioId:
  // evita disparar GET /Exercicios e /Exercicios/grupos a cada troca de aba.
  private cacheUsuarioId: number | null = null;
  private exerciciosCache$: Observable<Exercicio[]> | null = null;
  private gruposCache$: Observable<string[]> | null = null;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private verificarTrocaDeUsuario(): number | null {
    const uid = this.authService.obterUsuarioId();
    if (uid !== this.cacheUsuarioId) {
      this.cacheUsuarioId = uid;
      this.exerciciosCache$ = null;
      this.gruposCache$ = null;
    }
    return uid;
  }

  private chaveExercicios(uid: number | null): string | null {
    return uid ? `fitpa_swr_${uid}_exercicios` : null;
  }

  private chaveGrupos(uid: number | null): string | null {
    return uid ? `fitpa_swr_${uid}_exercicios_grupos` : null;
  }

  invalidarCache(): void {
    const uid = this.authService.obterUsuarioId();
    this.exerciciosCache$ = null;
    this.gruposCache$ = null;
    invalidarCacheSwr(this.chaveExercicios(uid));
    invalidarCacheSwr(this.chaveGrupos(uid));
  }

  listarTodos(): Observable<Exercicio[]> {
    const uid = this.verificarTrocaDeUsuario();
    if (!this.exerciciosCache$) {
      this.exerciciosCache$ = comCacheSwr(
        this.chaveExercicios(uid),
        this.http.get<Exercicio[]>(this.apiUrl)
      ).pipe(shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.exerciciosCache$;
  }

  obterGruposMusculares(): Observable<string[]> {
    const uid = this.verificarTrocaDeUsuario();
    if (!this.gruposCache$) {
      this.gruposCache$ = comCacheSwr(
        this.chaveGrupos(uid),
        this.http.get<string[]>(`${this.apiUrl}/grupos`)
      ).pipe(shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.gruposCache$;
  }

  buscarSimilares(exercicioId: number): Observable<ExercicioSimilar[]> {
    return this.http.get<ExercicioSimilar[]>(`${this.apiUrl}/${exercicioId}/similares`);
  }

  criar(payload: ExercicioCreateUpdatePayload): Observable<Exercicio> {
    return this.http.post<Exercicio>(this.apiUrl, payload).pipe(tap(() => this.invalidarCache()));
  }

  atualizar(id: number, payload: ExercicioCreateUpdatePayload): Observable<Exercicio> {
    return this.http
      .put<Exercicio>(`${this.apiUrl}/${id}`, payload)
      .pipe(tap(() => this.invalidarCache()));
  }

  deletar(id: number): Observable<{ mensagem: string }> {
    return this.http
      .delete<{ mensagem: string }>(`${this.apiUrl}/${id}`)
      .pipe(tap(() => this.invalidarCache()));
  }
}
