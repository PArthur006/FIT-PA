import { Observable, concat, of, tap } from 'rxjs';

export const SWR_CACHE_PREFIX = 'fitpa_swr_';

export function comCacheSwr<T>(
  chave: string | null,
  requisicao$: Observable<T>
): Observable<T> {
  if (!chave || typeof localStorage === 'undefined') {
    return requisicao$;
  }

  let salvo: string | null = null;
  try {
    salvo = localStorage.getItem(chave);
  } catch {
    return requisicao$;
  }

  const rede$ = requisicao$.pipe(
    tap((dados) => {
      try {
        localStorage.setItem(chave, JSON.stringify(dados));
      } catch {
        // Ignora quota excedida ou modo privado
      }
    })
  );

  if (salvo) {
    try {
      const cache = JSON.parse(salvo) as T;
      return concat(of(cache), rede$);
    } catch {
      try {
        localStorage.removeItem(chave);
      } catch {
        // Ignora
      }
    }
  }

  return rede$;
}

export function invalidarCacheSwr(chave: string | null): void {
  if (!chave || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(chave);
  } catch {
    // Ignora
  }
}

export function invalidarCacheSwrPorPrefixo(prefixo: string): void {
  if (!prefixo || typeof localStorage === 'undefined') return;
  try {
    const chavesParaRemover: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefixo)) {
        chavesParaRemover.push(key);
      }
    }
    for (const key of chavesParaRemover) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignora
  }
}

export function limparTodoCacheSwr(): void {
  invalidarCacheSwrPorPrefixo(SWR_CACHE_PREFIX);
}
