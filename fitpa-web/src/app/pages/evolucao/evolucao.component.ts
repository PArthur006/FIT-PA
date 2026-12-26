import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AnalyticsTreinosComponent } from '../../components/analytics-treinos/analytics-treinos.component';
import { PesagemComponent } from '../pesagem/pesagem.component';

export type AbaEvolucao = 'treinos' | 'corpo';

@Component({
  selector: 'app-evolucao',
  standalone: true,
  imports: [CommonModule, AnalyticsTreinosComponent, PesagemComponent],
  templateUrl: './evolucao.component.html',
})
export class EvolucaoComponent implements OnInit, OnDestroy {
  readonly abaAtiva = signal<AbaEvolucao>('treinos');
  private querySub: Subscription | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((params) => {
      const tab = (params.get('tab') || '').toLowerCase();
      this.abaAtiva.set(tab === 'corpo' ? 'corpo' : 'treinos');
    });
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }

  selecionarAba(aba: AbaEvolucao): void {
    if (this.abaAtiva() === aba) return;
    this.abaAtiva.set(aba);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: aba === 'corpo' ? 'corpo' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
