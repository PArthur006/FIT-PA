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

interface PrRenderItem {
  linhasNome: string[];
  valorTexto: string;
  alturaBloco: number;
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
    const largura = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = 1350;
    const ctxMedicao = canvas.getContext('2d');
    if (!ctxMedicao) return Promise.resolve(null);

    const listaEx = dados.exercicios.slice(0, 6);
    const exerciciosRestantes = Math.max(0, dados.exercicios.length - listaEx.length);

    // Pré-calcula quebra de linhas para cada PR (lista vertical, 1 abaixo do outro)
    ctxMedicao.font = '600 26px system-ui, -apple-system, sans-serif';
    const larguraMaxNomePr = 560;
    const lineHeightPr = 34;

    const prsCalculados: PrRenderItem[] = (dados.novosPrs ?? []).map((pr) => {
      const sinal = pr.diferencaKg > 0 ? '+' : '';
      const valorTexto = `${pr.novaCargaKg} kg (${sinal}${pr.diferencaKg} kg)`;
      const linhasNome = this.quebrarTextoEmLinhas(ctxMedicao, `• ${pr.nomeExercicio}`, larguraMaxNomePr);
      const alturaBloco = Math.max(46, linhasNome.length * lineHeightPr + 16);
      return { linhasNome, valorTexto, alturaBloco };
    });

    const yInicioExercicios = 520;
    const alturaListaEx = listaEx.length * 102 + (exerciciosRestantes > 0 ? 44 : 0);
    const yAposExercicios = yInicioExercicios + alturaListaEx;

    const alturaCaixaPr =
      prsCalculados.length > 0
        ? 78 + prsCalculados.reduce((acc, item) => acc + item.alturaBloco, 0) + 18
        : 0;

    const yFimConteudo =
      prsCalculados.length > 0 ? yAposExercicios + 24 + alturaCaixaPr : yAposExercicios;

    // Altura dinâmica garantindo no mínimo 1350px e espaço folgado para o rodapé
    const alturaFinal = Math.max(1350, yFimConteudo + 165);
    canvas.height = alturaFinal;

    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);

    // Fundo Ultra Dark com brilho roxo neon
    const bgGrad = ctx.createLinearGradient(0, 0, largura, alturaFinal);
    bgGrad.addColorStop(0, '#0A0A0A');
    bgGrad.addColorStop(0.5, '#120820');
    bgGrad.addColorStop(1, '#0A0A0A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, largura, alturaFinal);

    // Faixa superior roxo neon -> verde
    const topGrad = ctx.createLinearGradient(0, 0, largura, 0);
    topGrad.addColorStop(0, '#9d00ff');
    topGrad.addColorStop(1, '#00e676');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, largura, 14);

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

    // Lista de exercícios
    let y = 490;
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('RESUMO DA SESSÃO', 72, y);
    y += 30;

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

    if (exerciciosRestantes > 0) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `+ ${exerciciosRestantes} ${exerciciosRestantes === 1 ? 'outro exercício registrado' : 'outros exercícios registrados'}`,
        84,
        y + 22
      );
      y += 44;
    }

    // Bloco vertical de PRs (todos os PRs listados um abaixo do outro com quebra de linha)
    if (prsCalculados.length > 0) {
      y += 24;
      this.desenharRetanguloArredondado(ctx, 72, y, 936, alturaCaixaPr, 20, 'rgba(255,107,0,0.12)', '#ff6b00');

      ctx.fillStyle = '#ff6b00';
      ctx.font = '900 26px system-ui, -apple-system, sans-serif';
      const tituloPr =
        prsCalculados.length === 1 ? 'NOVO PR HOJE (1)' : `NOVOS PRs HOJE (${prsCalculados.length})`;
      ctx.fillText(tituloPr, 102, y + 48);

      let yPr = y + 84;
      for (let idx = 0; idx < prsCalculados.length; idx++) {
        const item = prsCalculados[idx];

        if (idx > 0) {
          ctx.fillStyle = 'rgba(255,107,0,0.22)';
          ctx.fillRect(102, yPr - 12, 876, 1);
        }

        // Nome do exercício (quebrado em múltiplas linhas se necessário)
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 26px system-ui, -apple-system, sans-serif';
        item.linhasNome.forEach((linha, lineIdx) => {
          ctx.fillText(linha, 102, yPr + 20 + lineIdx * lineHeightPr);
        });

        // Valor do PR alinhado à direita
        ctx.textAlign = 'right';
        ctx.fillStyle = '#00e676';
        ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(item.valorTexto, 978, yPr + 20);
        ctx.textAlign = 'left';

        yPr += item.alturaBloco;
      }
    }

    // Assinatura FIT-PA ancorada no rodapé
    const yLinhaRodape = alturaFinal - 110;
    ctx.fillStyle = '#262626';
    ctx.fillRect(72, yLinhaRodape, 936, 2);

    ctx.fillStyle = '#9d00ff';
    ctx.font = '900 38px system-ui, -apple-system, sans-serif';
    ctx.fillText('FIT-PA', 72, yLinhaRodape + 60);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#6b7280';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Cloud to Code · Ultra Performance', 1008, yLinhaRodape + 58);
    ctx.textAlign = 'left';

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  private quebrarTextoEmLinhas(ctx: CanvasRenderingContext2D, texto: string, maxWidth: number): string[] {
    const palavras = texto.split(/\s+/);
    const linhas: string[] = [];
    let linhaAtual = '';

    for (const palavra of palavras) {
      const teste = linhaAtual ? `${linhaAtual} ${palavra}` : palavra;
      if (ctx.measureText(teste).width <= maxWidth) {
        linhaAtual = teste;
      } else {
        if (linhaAtual) {
          linhas.push(linhaAtual);
        }
        linhaAtual = palavra;
      }
    }

    if (linhaAtual) {
      linhas.push(linhaAtual);
    }

    return linhas.length > 0 ? linhas : [texto];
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
