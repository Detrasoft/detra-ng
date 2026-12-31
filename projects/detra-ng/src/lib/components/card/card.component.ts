import {
  ChangeDetectionStrategy,
  Component,
  Input,
  booleanAttribute,
  inject,
} from '@angular/core';
import { DS_SKELETON_HOST, DsSkeletonDirective } from '../skeleton/skeleton.directive';

/** Variantes visuais do `ds-card`. */
export type CardVariant = 'default' | 'elevated' | 'outlined' | 'subtle' | 'ghost';

/** Espaçamento interno do corpo do `ds-card`. */
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

/**
 * Painel/Cartão genérico e totalmente customizável via variáveis CSS `--ds-card-*`.
 *
 * Slots de projeção suportados:
 * - `[dsCardHeader]` — cabeçalho customizado (lado esquerdo)
 * - `[dsCardActions]` — ações no canto superior direito do cabeçalho
 * - conteúdo padrão — corpo do cartão
 * - `[dsCardFooter]` — rodapé separado por linha divisória
 *
 * Customização no app hospedeiro:
 * Sobrescreva `--ds-card-bg`, `--ds-card-border`, `--ds-card-radius`, `--ds-card-shadow`,
 * `--ds-card-backdrop`, `--ds-card-padding`, `--ds-card-header-bg`, `--ds-card-footer-bg`, etc.
 */
@Component({
  selector: 'ds-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [DS_SKELETON_HOST],
  templateUrl: './card.component.html',
  styleUrl: './card.component.css',
  host: {
    class: 'ds-card-host',
    '[class.ds-card-host--interactive]': 'interactive',
  },
})
export class CardComponent {
  /** Estado do skeleton (`[skeleton]`), via host directive. */
  readonly sk = inject(DsSkeletonDirective);

  /** Título opcional exibido no cabeçalho quando `[dsCardHeader]` não substitui. */
  @Input() title = '';
  /** Subtítulo opcional exibido abaixo de `title`. */
  @Input() subtitle = '';
  /** Classe de ícone opcional (ex.: `'fa-solid fa-cloud-arrow-up'`) exibida antes do título. */
  @Input() icon = '';
  /** Variante visual do cartão. Padrão: `'default'`. */
  @Input() variant: CardVariant = 'default';
  /** Espaçamento interno do corpo. Padrão: `'md'`. */
  @Input() padding: CardPadding = 'md';
  /** Ativa elevação e destaque de borda ao passar o mouse (cartões clicáveis). */
  @Input({ transform: booleanAttribute }) interactive = false;
  /** Classe(s) CSS adicionais aplicadas diretamente no elemento `.ds-card`. */
  @Input() cardClass = '';
  /** Rótulo acessível opcional para o `<section>` interno. */
  @Input() ariaLabel: string | null = null;
}
