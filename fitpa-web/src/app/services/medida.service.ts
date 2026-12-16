import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface MedidaCreateDto {
  data: string; // YYYY-MM-DD
  alturaCm?: number | null;
  cinturaCm?: number | null;
  abdomenCm?: number | null;
  toraxCm?: number | null;
  bracoDireitoCm?: number | null;
  bracoEsquerdoCm?: number | null;
  coxaDireitaCm?: number | null;
  coxaEsquerdaCm?: number | null;
}

export interface MedidaResponseDto extends MedidaCreateDto {
  id: number;
  relacaoCinturaAltura?: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class MedidaService {
  private apiUrl = `${environment.apiUrl}/Medidas`;

  constructor(private http: HttpClient) {}

  listar(): Observable<MedidaResponseDto[]> {
    return this.http.get<MedidaResponseDto[]>(this.apiUrl);
  }

  registrar(dto: MedidaCreateDto): Observable<MedidaResponseDto> {
    return this.http.post<MedidaResponseDto>(this.apiUrl, dto);
  }

  deletar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
