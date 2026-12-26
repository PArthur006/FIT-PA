import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MedidaService, MedidaCreateDto, MedidaResponseDto } from '../../services/medida.service';
import { DecimalInputDirective } from '../../directives/decimal-input.directive';
import { obterDataLocalYMD } from '../../core/date-utils';
import { PtBrNumberPipe } from '../../core/format-utils';

@Component({
  selector: 'app-medidas-corporais',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalInputDirective, PtBrNumberPipe],
  templateUrl: './medidas-corporais.component.html',
})
export class MedidasCorporaisComponent implements OnInit {
  medidas: MedidaResponseDto[] = [];
  carregando = false;
  salvando = false;
  erro = '';
  sucesso = '';
  isSheetFormAberto = false;

  form: MedidaCreateDto = this.criarFormVazio();

  constructor(
    private medidaService: MedidaService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.carregarMedidas();
    }
  }

  get ultimaMedida(): MedidaResponseDto | null {
    return this.medidas[0] ?? null;
  }

  carregarMedidas(): void {
    this.carregando = true;
    this.erro = '';
    this.medidaService.listar().subscribe({
      next: (lista) => {
        this.medidas = lista;
        if (lista[0]?.alturaCm && !this.form.alturaCm) {
          this.form.alturaCm = lista[0].alturaCm;
        }
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar medidas:', err);
        this.erro = 'Não foi possível carregar suas medidas corporais.';
        this.carregando = false;
        this.cdr.detectChanges();
      },
    });
  }

  abrirFormulario(): void {
    this.erro = '';
    this.sucesso = '';
    this.isSheetFormAberto = true;
    this.cdr.detectChanges();
  }

  fecharFormulario(): void {
    this.isSheetFormAberto = false;
    this.cdr.detectChanges();
  }

  salvar(): void {
    if (this.salvando) return;
    this.salvando = true;
    this.erro = '';
    this.sucesso = '';
    this.cdr.detectChanges();

    this.medidaService.registrar(this.form).subscribe({
      next: () => {
        const alturaPreservada = this.form.alturaCm;
        this.form = this.criarFormVazio();
        this.form.alturaCm = alturaPreservada;
        this.salvando = false;
        this.isSheetFormAberto = false;
        this.sucesso = 'Medidas registradas com sucesso!';
        this.carregarMedidas();
      },
      error: (err) => {
        this.salvando = false;
        this.erro = err?.error?.mensagem || 'Não foi possível salvar as medidas.';
        this.cdr.detectChanges();
      },
    });
  }

  excluir(id: number): void {
    this.medidaService.deletar(id).subscribe({
      next: () => {
        this.medidas = this.medidas.filter((m) => m.id !== id);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.erro = err?.error?.mensagem || 'Erro ao excluir medida.';
        this.cdr.detectChanges();
      },
    });
  }

  formatarDataBr(dataIso: string): string {
    const p = dataIso.slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dataIso;
  }

  private criarFormVazio(): MedidaCreateDto {
    return {
      data: obterDataLocalYMD(),
      alturaCm: null,
      cinturaCm: null,
      abdomenCm: null,
      toraxCm: null,
      bracoDireitoCm: null,
      bracoEsquerdoCm: null,
      coxaDireitaCm: null,
      coxaEsquerdaCm: null,
    };
  }
}
