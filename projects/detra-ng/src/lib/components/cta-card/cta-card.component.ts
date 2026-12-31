import {
  ChangeDetectionStrategy,
  Component,
  Input,
  booleanAttribute,
  inject,
} from '@angular/core';
import { DS_SKELETON_HOST, DsSkeletonDirective } from '../skeleton/skeleton.directive';

/** Tom visual do cartão de CTA (`ds-cta-card`). */
export type CtaCardTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

/**
 * Cartão de chamada para ação (CTA) de rodapé/encerramento de fluxos,
 * totalmente customizável via variáveis CSS `--ds-cta-*`.
 *
 * Projete os botões de ação diretamente no conteúdo padrão (ou com `[dsCtaActions]`).
 *
 * Exemplo:
 * ```html
 * <ds-cta-card
 *   icon="fa-solid fa-file-import"
 *   title="Confirmar Importação"
 *   description="Revise os dados antes de prosseguir."
 * >
 *   <ds-button variant="success" size="lg" (click)="importar()">Importar</ds-button>
 * </ds-cta-card>
 * ```
 */
@Component({
  selector: 'ds-cta-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [DS_SKELETON_HOST],
  templateUrl: './cta-card.component.html',
  styleUrl: './cta-card.component.css',
  host: {
    class: 'ds-cta-card-host',
  },
})
export class CtaCardComponent {
  /** Estado do skeleton (`[skeleton]`), via host directive. */
  readonly sk = inject(DsSkeletonDirective);

  /** Título principal do CTA. */
  @Input() title = '';
  /** Texto auxiliar exibido abaixo do título. */
  @Input() description = '';
  /** Classe de ícone (ex.: `'fa-solid fa-circle-check'`). */
  @Input() icon = '';
  /** Tom visual (ajusta gradiente, borda e ícone). Padrão: `'brand'`. */
  @Input() tone: CtaCardTone = 'brand';
  /** Destaca o cartão com uma pulsação temporária de atenção. */
  @Input({ transform: booleanAttribute }) pulse = false;
  /** Classe(s) CSS adicionais aplicadas no container `.ds-cta-card`. */
  @Input() cardClass = '';
}
