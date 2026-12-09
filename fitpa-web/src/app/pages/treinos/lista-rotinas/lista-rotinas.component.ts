import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { RotinaService, RotinaResponseDto } from '../../../services/rotina.service';
import { TreinoService } from '../../../services/treino.service';

@Component({
  selector: 'app-lista-rotinas',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './lista-rotinas.component.html',
})
export class ListaRotinasComponent implements OnInit {
  rotinas: RotinaResponseDto[] = [];
  carregando: boolean = false;
  erro: string = '';

  // Modal de confirmação de exclusão
  rotinaParaExcluir: RotinaResponseDto | null = null;
  excluindo: boolean = false;

  constructor(
    private rotinaService: RotinaService,
    private treinoService: TreinoService,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) {}

  get dataSelecionadaIso(): string {
    return this.treinoService.obterDataSelecionada();
  }

  get isDataDiferenteDeHoje(): boolean {
    return this.dataSelecionadaIso !== this.treinoService.obterHojeIso();
  }

  get dataSelecionadaFormatada(): string {
    const partes = this.dataSelecionadaIso.split('-');
    if (partes.length !== 3) return this.dataSelecionadaIso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.carregarRotinas();
    }
  }

  carregarRotinas() {
    this.carregando = true;
    this.erro = '';

    this.rotinaService.listarRotinas().subscribe({
      next: (dados) => {
        this.rotinas = dados;
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar rotinas:', err);
        this.erro = 'Não foi possível carregar suas rotinas.';
        this.carregando = false;
        this.cdr.detectChanges();
      },
    });
  }

  iniciarTreinoDeRotina(rotina: RotinaResponseDto) {
    this.router.navigate(['/novo-treino'], {
      queryParams: { rotinaId: rotina.id },
      state: { rotinaBase: rotina },
    });
  }

  editarRotina(rotina: RotinaResponseDto) {
    this.router.navigate(['/nova-rotina', rotina.id]);
  }

  abrirModalExclusao(rotina: RotinaResponseDto) {
    this.rotinaParaExcluir = rotina;
  }

  fecharModalExclusao() {
    if (this.excluindo) return;
    this.rotinaParaExcluir = null;
  }

  confirmarExclusao() {
    if (!this.rotinaParaExcluir) return;

    const id = this.rotinaParaExcluir.id;
    this.excluindo = true;

    this.rotinaService.deletarRotina(id).subscribe({
      next: () => {
        this.rotinas = this.rotinas.filter((r) => r.id !== id);
        this.excluindo = false;
        this.rotinaParaExcluir = null;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao excluir rotina:', err);
        this.erro = 'Erro ao excluir a rotina. Tente novamente.';
        this.excluindo = false;
        this.rotinaParaExcluir = null;
        this.cdr.detectChanges();
      },
    });
  }
}
