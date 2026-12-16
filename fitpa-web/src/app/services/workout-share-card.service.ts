import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NovoPrDetectadoDto } from './treino.service';

export interface WorkoutShareData {
  dataIso: string;
  titulo: string;
  exercicios: Array<{
    nome: string;
    grupoMuscular: string;
    tipo: string;
    totalSeries: number;
    melhorCargaKg: number;
    duracaoMinutos?: number | null;
    distanciaKm?: number | null;
  }>;
  volumeTotalKg: number;
  totalSeries: number;
  minutosCardio: number;
  novosPrs: NovoPrDetectadoDto[];
}

@Injectable({
  providedIn: 'root',
})
export class WorkoutShareCardService {
  private isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) platformId: Object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  async compartilharOuBaixar(dados: WorkoutShareData): Promise<'shared' | 'downloaded' | 'unsupported'> {
    if (!this.isBrowser) return 'unsupported';

    const blob = await this.gerarImagemBlob(dados);
    if (!blob) return 'unsupported';

    const nomeArquivo = `fitpa-treino-${dados.dataIso}.png`;
    const file = new File([blob], nomeArquivo, { type: 'image/png' });

    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };

    if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
      try {
        await nav.share({
          title: `FIT-PA · ${dados.titulo}`,
          text: `Treino concluído no FIT-PA! Volume total: ${Math.round(dados.volumeTotalKg).toLocaleString('pt-BR')} kg.`,
          files: [file],
        });
        return 'shared';
      } catch {
        // Fallback para download caso usuário cancele ou navegador bloqueie files no share
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'downloaded';
  }

  private gerarImagemBlob(dados: WorkoutShareData): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);

    // Fundo Ultra Dark com brilho roxo neon
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    bgGrad.addColorStop(0, '#0A0A0A');
    bgGrad.addColorStop(0.5, '#120820');
    bgGrad.addColorStop(1, '#0A0A0A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Faixa superior roxo neon
    const topGrad = ctx.createLinearGradient(0, 0, 1080, 0);
    topGrad.addColorStop(0, '#9d00ff');
    topGrad.addColorStop(1, '#00e676');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 1080, 14);

    // Tag superior
    ctx.fillStyle = '#00e676';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('TREINO CONCLUÍDO', 72, 110);

    // Data formatada
    const partes = dados.dataIso.split('-');
    const dataBr = partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dados.dataIso;
    ctx.fillStyle = '#9ca3af';
    ctx.font = '600 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(dataBr, 1008, 110);
    ctx.textAlign = 'left';

    // Título
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px system-ui, -apple-system, sans-serif';
    ctx.fillText(this.truncar(dados.titulo, 26), 72, 195);

    // 3 Cards KPI
    const volTexto =
      dados.volumeTotalKg >= 1000
        ? `${(dados.volumeTotalKg / 1000).toFixed(2)} t`
        : `${Math.round(dados.volumeTotalKg)} kg`;

    this.desenharCardKpi(ctx, 72, 250, 290, 170, 'TONAGEM TOTAL', volTexto, '#00e676');
    this.desenharCardKpi(ctx, 395, 250, 290, 170, 'SÉRIES VÁLIDAS', String(dados.totalSeries), '#9d00ff');
    this.desenharCardKpi(
      ctx,
      718,
      250,
      290,
      170,
      dados.minutosCardio > 0 ? 'CARDIO (MIN)' : 'EXERCÍCIOS',
      dados.minutosCardio > 0 ? `${dados.minutosCardio} min` : String(dados.exercicios.length),
      '#ff6b00'
    );

    // Lista de exercícios (até 6)
    let y = 490;
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('RESUMO DA SESSÃO', 72, y);
    y += 30;

    const listaEx = dados.exercicios.slice(0, 6);
    for (const ex of listaEx) {
      this.desenharRetanguloArredondado(ctx, 72, y, 936, 86, 18, '#141414', '#262626');
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(this.truncar(ex.nome, 34), 102, y + 40);

      ctx.fillStyle = '#ff6b00';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(ex.grupoMuscular.toUpperCase(), 102, y + 68);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#00e676';
      ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
      const detalhe =
        ex.tipo === 'Cardio'
          ? `${ex.duracaoMinutos ?? 0} min${ex.distanciaKm ? ` · ${ex.distanciaKm} km` : ''}`
          : `${ex.totalSeries} séries · ${ex.melhorCargaKg} kg`;
      ctx.fillText(detalhe, 978, y + 54);
      ctx.textAlign = 'left';

      y += 102;
    }

    // Banner de PRs (se houver)
    if (dados.novosPrs.length > 0 && y < 1140) {
      y += 14;
      this.desenharRetanguloArredondado(ctx, 72, y, 936, 110, 20, 'rgba(255,107,0,0.14)', '#ff6b00');
      ctx.fillStyle = '#ff6b00';
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(`NOVOS PRs HOJE (${dados.novosPrs.length})`, 102, y + 44);

      ctx.fillStyle = '#ffffff';
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      const textoPrs = dados.novosPrs
        .slice(0, 2)
        .map((p) => `${p.nomeExercicio}: ${p.novaCargaKg}kg`)
        .join('  •  ');
      ctx.fillText(this.truncar(textoPrs, 58), 102, y + 84);
    }

    // Assinatura FIT-PA
    ctx.fillStyle = '#262626';
    ctx.fillRect(72, 1240, 936, 2);

    ctx.fillStyle = '#9d00ff';
    ctx.font = '900 38px system-ui, -apple-system, sans-serif';
    ctx.fillText('FIT-PA', 72, 1300);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#6b7280';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Cloud to Code · Ultra Performance', 1008, 1298);
    ctx.textAlign = 'left';

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  private desenharCardKpi(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    titulo: string,
    valor: string,
    corValor: string
  ): void {
    this.desenharRetanguloArredondado(ctx, x, y, w, h, 24, '#141414', '#262626');
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(titulo, x + 28, y + 52);

    ctx.fillStyle = corValor;
    ctx.font = '900 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(valor, x + 28, y + 126);
  }

  private desenharRetanguloArredondado(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
    stroke: string
  ): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private truncar(texto: string, max: number): string {
    return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
  }
}
