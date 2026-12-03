import { DOCUMENT, CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  ViewEncapsulation,
  inject,
} from '@angular/core';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { DS_SKELETON_HOST, DsSkeletonDirective } from '../skeleton/skeleton.directive';

@Component({
  selector: 'ds-dialog',
  hostDirectives: [DS_SKELETON_HOST],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, OverlayModule],
  template: `
    <ng-template #dialogTemplate>
      <div
        class="ds-dialog-overlay"
        [class.ds-dialog-overlay--hybrid]="hybrid"
        [class.ds-dialog-overlay--maximized]="maximized"
        (click)="onBackdropClick()"
      >
        <div
          class="ds-dialog-shell"
          [ngClass]="cardClass"
          [class.ds-dialog--hybrid]="hybrid"
          [class.ds-dialog--maximized]="maximized"
          [class.ds-sk]="sk.active()"
          [class.ds-sk-cover]="sk.active()"
          [attr.data-testid]="cardTestId || null"
          [attr.aria-busy]="sk.active() ? 'true' : null"
          role="dialog"
          aria-modal="true"
          (click)="$event.stopPropagation()"
        >
          <div *ngIf="hybrid" class="ds-dialog__handle" aria-hidden="true"><span></span></div>

          <header
            class="ds-dialog__header"
            [class.ds-dialog__header--forced]="showHeader === true || !!title"
            (dblclick)="onHeaderDblClick()"
          >
            <div class="ds-dialog__header-slot">
              <ng-content select="[dsDialogHeader]"></ng-content>
              <div *ngIf="title" class="ds-dialog__titles">
                <h2 class="ds-dialog__title">{{ title }}</h2>
                <p *ngIf="subtitle" class="ds-dialog__subtitle">{{ subtitle }}</p>
              </div>
            </div>
            <div *ngIf="maximizable || closable" class="ds-dialog__controls">
              <button
                *ngIf="maximizable"
                type="button"
                class="ds-dialog__win-btn ds-dialog__win-btn--max"
                data-testid="ds-dialog-maximize"
                [attr.aria-label]="maximized ? restoreAriaLabel : maximizeAriaLabel"
                [attr.title]="maximized ? restoreAriaLabel : maximizeAriaLabel"
                [attr.aria-pressed]="maximized"
                (click)="toggleMaximize()"
              >
                <svg *ngIf="!maximized" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <rect x="1.5" y="1.5" width="9" height="9" rx="1.5" stroke="currentColor" stroke-width="1.35" />
                </svg>
                <svg *ngIf="maximized" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 3.5V2.2C3.5 1.81 3.81 1.5 4.2 1.5H9.8C10.19 1.5 10.5 1.81 10.5 2.2V7.8C10.5 8.19 10.19 8.5 9.8 8.5H8.5"
                    stroke="currentColor"
                    stroke-width="1.25"
                    stroke-linecap="round"
                  />
                  <rect x="1.5" y="3.5" width="7" height="7" rx="1.3" stroke="currentColor" stroke-width="1.25" />
                </svg>
              </button>
              <button
                *ngIf="closable"
                type="button"
                class="ds-dialog__win-btn ds-dialog__win-btn--close"
                [attr.data-testid]="closeTestId || 'ds-dialog-close'"
                [attr.aria-label]="closeAriaLabel"
                [attr.title]="closeAriaLabel"
                (click)="onClose.emit()"
              >
                <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path
                    d="M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5"
                    stroke="currentColor"
                    stroke-width="1.55"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            </div>
          </header>

          <ng-container *ngIf="sk.active()">
            <div class="ds-sk-ph ds-sk-inline">
              <span data-sk class="ds-sk-dot"></span>
              <span data-sk class="ds-sk-title"></span>
            </div>
            <div class="ds-sk-ph ds-sk-stack">
              <span data-sk class="ds-sk-line"></span>
              <span data-sk class="ds-sk-line"></span>
              <span data-sk class="ds-sk-line"></span>
            </div>
            <div class="ds-sk-ph ds-sk-inline ds-sk-end">
              <span data-sk class="ds-sk-btn"></span>
              <span data-sk class="ds-sk-btn"></span>
            </div>
          </ng-container>

          <div class="ds-dialog__body">
            <ng-content></ng-content>
          </div>

          <footer class="ds-dialog__footer"><ng-content select="[dsDialogFooter]"></ng-content></footer>
        </div>
      </div>
    </ng-template>
  `,
  styleUrl: './dialog.component.css',
  encapsulation: ViewEncapsulation.None,
})
export class DialogComponent implements OnDestroy {
  /** Estado do skeleton (`[skeleton]`), via host directive. */
  readonly sk = inject(DsSkeletonDirective);

  private readonly overlay = inject(Overlay);
  private readonly vcr = inject(ViewContainerRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly doc = inject(DOCUMENT);

  @Input() cardClass = 'ds-dialog-card';
  @Input() cardTestId: string | null = null;
  @Input() closeOnBackdropClick = true;
  @Input() closeOnEsc = true;
  /** Modo híbrido: janela central no desktop (>= 1024px) e folha de baixo para cima em tablet/mobile. */
  @Input() hybrid = true;
  /** Exibe o botão Maximizar/Restaurar estilo janela do Windows no desktop (>= 1024px). */
  @Input() maximizable = true;
  /** Exibe o botão padrão Fechar (×) no cabeçalho quando o cabeçalho está visível. */
  @Input() closable = true;
  /** Título opcional quando `[dsDialogHeader]` não é projetado. */
  @Input() title = '';
  /** Subtítulo opcional quando `title` está definido. */
  @Input() subtitle = '';
  /** Força exibição do cabeçalho mesmo sem `title` nem `[dsDialogHeader]`. */
  @Input() showHeader: boolean | null = null;
  @Input() closeAriaLabel = 'Fechar';
  @Input() maximizeAriaLabel = 'Maximizar';
  @Input() restoreAriaLabel = 'Restaurar';
  @Input() closeTestId: string | null = null;
  /**
   * Destrói o overlay quando o Router navega (inclusive mudança só de query params).
   * Padrão `false`: telas que sincronizam seleção na URL (`router.navigate([], { queryParams })`)
   * fechavam a gaveta sem avisar. O overlay já é destruído no `ngOnDestroy`.
   */
  @Input() disposeOnNavigation = false;

  maximized = false;

  private _isOpen = false;
  @Input()
  get isOpen(): boolean {
    return this._isOpen;
  }
  set isOpen(value: boolean) {
    if (this._isOpen !== value) {
      this._isOpen = value;
      if (value) {
        this.open();
      } else {
        this.close();
      }
    }
  }

  @Output() onClose = new EventEmitter<void>();

  @ViewChild('dialogTemplate') dialogTemplate!: TemplateRef<unknown>;
  private overlayRef: OverlayRef | null = null;
  private closingInternally = false;

  private readonly onDocKeydown = (event: KeyboardEvent): void => {
    if (!this._isOpen || !this.closeOnEsc || !this.closeOnBackdropClick || event.key !== 'Escape') {
      return;
    }
    const panes = this.doc.querySelectorAll('.cdk-overlay-container .cdk-overlay-pane');
    const topPane = panes.length ? panes[panes.length - 1] : null;
    if (topPane && this.overlayRef && topPane !== this.overlayRef.overlayElement) {
      return;
    }
    event.preventDefault();
    this.onClose.emit();
  };

  ngOnDestroy(): void {
    this.close();
  }

  onBackdropClick(): void {
    if (this.closeOnBackdropClick) {
      this.onClose.emit();
    }
  }

  toggleMaximize(): void {
    if (!this.maximizable) return;
    this.maximized = !this.maximized;
    this.cdr.markForCheck();
  }

  onHeaderDblClick(): void {
    if (!this.maximizable || typeof window === 'undefined' || window.innerWidth < 1024) return;
    this.toggleMaximize();
  }

  private open(): void {
    if (this.overlayRef || !this._isOpen) return;
    if (!this.dialogTemplate) {
      // Defer execution until view is initialized
      setTimeout(() => this.open(), 0);
      return;
    }

    const positionStrategy = this.overlay
      .position()
      .global()
      .centerHorizontally()
      .centerVertically();

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.block(),
      hasBackdrop: false,
      disposeOnNavigation: this.disposeOnNavigation,
    });
    this.doc.addEventListener('keydown', this.onDocKeydown, true);

    const ref = this.overlayRef;
    // Overlay destruído por fora (ex.: navegação com disposeOnNavigation): sincroniza o estado
    // para que o próximo [isOpen]="true" abra de novo, e avisa o pai via onClose.
    ref.detachments().subscribe(() => {
      if (this.overlayRef !== ref) return;
      this.doc.removeEventListener('keydown', this.onDocKeydown, true);
      this.overlayRef = null;
      this.maximized = false;
      if (this._isOpen) {
        this._isOpen = false;
        if (!this.closingInternally) this.onClose.emit();
      }
    });

    const portal = new TemplatePortal(this.dialogTemplate, this.vcr);
    const viewRef = ref.attach(portal);
    viewRef.detectChanges();
  }

  private close(): void {
    this.doc.removeEventListener('keydown', this.onDocKeydown, true);
    this.maximized = false;
    const ref = this.overlayRef;
    if (!ref) return;
    this.overlayRef = null;
    this.closingInternally = true;
    try {
      ref.dispose();
    } finally {
      this.closingInternally = false;
    }
  }
}
