import {
  trigger,
  transition,
  style,
  query,
  animate,
  group,
} from '@angular/animations';

const slideHorizontal = (direcao: 'esquerda' | 'direita') => {
  const entradaX = direcao === 'esquerda' ? '18%' : '-18%';
  const saidaX = direcao === 'esquerda' ? '-12%' : '12%';

  return [
    style({ position: 'relative' }),
    query(
      ':enter, :leave',
      [
        style({
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
        }),
      ],
      { optional: true }
    ),
    query(
      ':enter',
      [
        style({
          opacity: 0,
          transform: `translateX(${entradaX})`,
        }),
      ],
      { optional: true }
    ),
    group([
      query(
        ':leave',
        [
          animate(
            '160ms ease-out',
            style({
              opacity: 0,
              transform: `translateX(${saidaX})`,
            })
          ),
        ],
        { optional: true }
      ),
      query(
        ':enter',
        [
          animate(
            '240ms cubic-bezier(0.22, 1, 0.36, 1)',
            style({
              opacity: 1,
              transform: 'translateX(0)',
            })
          ),
        ],
        { optional: true }
      ),
    ]),
  ];
};

/**
 * Transição direcional entre abas da Bottom Bar (:increment / :decrement)
 * com fallback suave Slide-Up + Fade para demais rotas.
 */
export const routeTransitionAnimations = trigger('routeAnimations', [
  transition(':increment', slideHorizontal('esquerda')),
  transition(':decrement', slideHorizontal('direita')),
  transition('* <=> *', [
    style({ position: 'relative' }),
    query(
      ':enter, :leave',
      [
        style({
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
        }),
      ],
      { optional: true }
    ),
    query(
      ':enter',
      [
        style({
          opacity: 0,
          transform: 'translateY(10px)',
        }),
      ],
      { optional: true }
    ),
    group([
      query(
        ':leave',
        [
          animate(
            '140ms ease-out',
            style({
              opacity: 0,
              transform: 'translateY(-6px)',
            })
          ),
        ],
        { optional: true }
      ),
      query(
        ':enter',
        [
          animate(
            '220ms 40ms cubic-bezier(0.22, 1, 0.36, 1)',
            style({
              opacity: 1,
              transform: 'translateY(0)',
            })
          ),
        ],
        { optional: true }
      ),
    ]),
  ]),
]);
