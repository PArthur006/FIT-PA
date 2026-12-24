import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FeedbackService } from './feedback.service';
import { environment } from '../../environments/environment';

describe('FeedbackService', () => {
  let service: FeedbackService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FeedbackService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve controlar abertura e fechamento do modal rápido de feedback', () => {
    expect(service.modalRapidoAberto()).toBe(false);
    service.abrirModalRapido('/novo-treino');
    expect(service.modalRapidoAberto()).toBe(true);
    expect(service.rotaOrigemModal()).toBe('/novo-treino');
    service.fecharModalRapido();
    expect(service.modalRapidoAberto()).toBe(false);
  });

  it('deve enviar novo feedback e notificar feedbackEnviado$', () => {
    let notificado = false;
    service.feedbackEnviado$.subscribe(() => (notificado = true));

    service
      .enviarFeedback({
        tipo: 'Melhoria',
        mensagem: 'Adicionar filtro por data nos feedbacks',
        rotaOrigem: '/novo-treino',
      })
      .subscribe((res) => {
        expect(res.id).toBe(42);
        expect(res.tipo).toBe('Melhoria');
      });

    const req = httpMock.expectOne(`${environment.apiUrl}/Feedbacks`);
    expect(req.request.method).toBe('POST');
    req.flush({
      id: 42,
      usuarioId: 1,
      autorNome: 'Atleta',
      autorEmail: 'atleta@fitpa.dev',
      tipo: 'Melhoria',
      mensagem: 'Adicionar filtro por data nos feedbacks',
      rotaOrigem: '/novo-treino',
      criadoEmUtc: '2026-12-23T13:00:00Z',
    });

    expect(notificado).toBe(true);
  });
});
