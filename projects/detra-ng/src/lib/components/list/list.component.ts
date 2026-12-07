import {
  Component,
  ChangeDetectionStrategy,
  Input,
  Output,
  EventEmitter,
  ContentChildren,
  ContentChild,
  QueryList,
  TemplateRef,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  NgZone,
  inject,
  ChangeDetectorRef,
  HostListener,
  ViewContainerRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Observable, Subscription, from, isObservable, of, take } from 'rxjs';
import { ListColumnDirective } from './list-column.directive';
import { DS_SKELETON_HOST, DS_SKELETON_ROWS, DsSkeletonDirective } from '../skeleton/skeleton.directive';

/** Opções padrão de itens por página de toda grid ds-list. */
export const DS_LIST_PAGE_SIZE_OPTIONS: readonly number[] = [10, 25, 50, 100];

function pageSizeStorageKey(listId: string): string {
  return `ds-list-page-size-${listId}`;
}

/**
 * Itens por página salvos no navegador para a grid `listId` (um valor por grid), ou `fallback`.
 * Útil em paginação no servidor para já buscar a primeira página com o tamanho preferido.
 */
export function readDsListPageSize(
  listId: string | null | undefined,
  fallback = DS_LIST_PAGE_SIZE_OPTIONS[0],
  options: readonly number[] = DS_LIST_PAGE_SIZE_OPTIONS,
): number {
  if (!listId) return fallback;
  try {
    const saved = Number(localStorage.getItem(pageSizeStorageKey(listId)));
    return Number.isInteger(saved) && saved > 0 && (!options.length || options.includes(saved)) ? saved : fallback;
  } catch {
    return fallback;
  }
}

/** Grava a preferência de itens por página da grid `listId`. */
export function writeDsListPageSize(listId: string | null | undefined, size: number): void {
  if (!listId) return;
  try {
    localStorage.setItem(pageSizeStorageKey(listId), String(size));
  } catch {
    // localStorage indisponível (modo privado, bloqueio): segue só em memória.
  }
}

/**
 * Busca preguiçosa do detalhe de uma linha expandida (`[expandLoader]`): recebe a linha e devolve
 * o detalhe direto, numa Promise ou num Observable (só o primeiro valor é usado).
 */
export type DsListExpandLoader<T = any, D = any> = (row: T) => Observable<D> | Promise<D> | D;

/**
 * Contexto dos templates da linha expandida (`#expandTemplate`, `#expandFooterTemplate`,
 * `#expandLoadingTemplate`, `#expandErrorTemplate`).
 * `let-detail` (ou `let-x` sem nome) é o detalhe carregado; sem `expandLoader`, é a própria linha.
 */
export interface DsListExpandContext<T = any, D = any> {
  $implicit: D | undefined;
  detail: D | undefined;
  row: T;
  loading: boolean;
  /** `undefined` sem erro; senão o erro da última busca. */
  error: unknown;
  /** Busca o detalhe de novo (ex.: depois de salvar um formulário dentro do card). */
  reload: () => void;
  /** Recolhe esta linha. */
  collapse: () => void;
}

/** Evento de `(expandChange)`. */
export interface DsListExpandChange<T = any> {
  row: T;
  expanded: boolean;
}

interface ExpandEntry {
  ctx: DsListExpandContext;
  sub?: Subscription;
  loaded: boolean;
}

let nextListUid = 0;

@Component({
  selector: 'ds-list',
  hostDirectives: [DS_SKELETON_HOST],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, OverlayModule],
  styleUrl: './list.component.css',
  template: `
    <!-- ═══════════════════════════════════════════
         TOOLBAR / ACTIONS HEADER
         ═══════════════════════════════════════════ -->
    <div
      *ngIf="listTitle || maximizable || showToolbar"
      class="ds-list__toolbar"
    >
      <div #inlineTitleSlot class="ds-list__toolbar-left">
        <div class="ds-list__toolbar-title" *ngIf="listTitle">
          <span class="ds-list__toolbar-title-text">{{ listTitle }}</span>
          <small *ngIf="listSubtitle" class="ds-list__toolbar-subtitle">{{ listSubtitle }}</small>
        </div>
        <div #projectedTitleSlot class="ds-list__projected-title">
          <ng-content select="[list-title]"></ng-content>
        </div>
      </div>

      <div #inlineActionsSlot class="ds-list__toolbar-actions">
        <div #projectedActionsSlot class="ds-list__projected-actions">
          <ng-content select="[list-actions]"></ng-content>
        </div>

        <button
          *ngIf="maximizable"
          #inlineMaximizeBtn
          type="button"
          class="ds-list__btn-maximize"
          (click)="toggleMaximize()"
          [attr.aria-label]="isMaximized ? 'Restaurar tamanho' : 'Maximizar tela'"
          [title]="isMaximized ? 'Restaurar tamanho' : 'Maximizar tela'"
        >
          <i *ngIf="!isMaximized" class="fa-solid fa-expand"></i>
          <i *ngIf="isMaximized" class="fa-solid fa-compress"></i>
          <span class="ds-list__btn-maximize-text">{{ isMaximized ? 'Restaurar' : 'Maximizar' }}</span>
        </button>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         INLINE TABLE (when not maximized)
         ═══════════════════════════════════════════ -->
    <div class="ds-list__inline-view" [style.display]="isMaximized ? 'none' : 'block'">
      <ng-container *ngTemplateOutlet="tableContentTemplate"></ng-container>
    </div>

    <!-- ═══════════════════════════════════════════
         INLINE PLACEHOLDER (when maximized)
         ═══════════════════════════════════════════ -->
    <div *ngIf="isMaximized" class="ds-list__placeholder">
      <div class="ds-list__placeholder-content">
        <div class="ds-list__placeholder-icon">
          <i class="fa-solid fa-expand"></i>
        </div>
        <div class="ds-list__placeholder-text">
          <span class="ds-list__placeholder-title">Tabela aberta em tela cheia</span>
          <span class="ds-list__placeholder-subtitle">A visualização em modal está ativa.</span>
        </div>
        <button
          type="button"
          class="ds-list__btn-maximize"
          (click)="toggleMaximize()"
          title="Restaurar tamanho original"
        >
          <i class="fa-solid fa-compress"></i>
          <span>Restaurar</span>
        </button>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         MODAL TEMPLATE (Rendered via CDK Overlay)
         ═══════════════════════════════════════════ -->
    <ng-template #modalTemplate>
      <div class="ds-list-modal__backdrop" (click)="closeMaximize()">
        <div
          class="ds-list-modal__card"
          (click)="$event.stopPropagation()"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="listTitle || 'Tabela em tela cheia'"
        >
          <!-- Header do Modal -->
          <div class="ds-list-modal__header">
            <div class="ds-list-modal__header-left">
              <div class="ds-list-modal__title-group" *ngIf="listTitle">
                <h3 class="ds-list-modal__title">
                  <i class="fa-solid fa-table-list"></i>
                  {{ listTitle }}
                </h3>
                <p *ngIf="listSubtitle" class="ds-list-modal__subtitle">{{ listSubtitle }}</p>
              </div>
              <div class="ds-list-modal__title-slot"></div>
            </div>

            <div class="ds-list-modal__header-actions">
              <!-- Slot onde os botões projetados (CSV, Excel) são inseridos -->
              <div class="ds-list-modal__actions-slot"></div>

              <button
                type="button"
                class="ds-list__btn-maximize ds-list__btn-maximize--restore"
                (click)="closeMaximize()"
                title="Restaurar tamanho (Esc)"
                aria-label="Restaurar tamanho"
              >
                <i class="fa-solid fa-compress"></i>
                <span class="ds-list__btn-maximize-text">Restaurar</span>
              </button>

              <button
                type="button"
                class="ds-list-modal__btn-close"
                (click)="closeMaximize()"
                title="Fechar modal (Esc)"
                aria-label="Fechar"
              >
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>

          <!-- Corpo do Modal com a tabela e paginação -->
          <div class="ds-list-modal__body">
            <ng-container *ngTemplateOutlet="tableContentTemplate"></ng-container>
          </div>
        </div>
      </div>
    </ng-template>

    <!-- ═══════════════════════════════════════════
         SHARED TABLE + CARDS TEMPLATE
         ═══════════════════════════════════════════ -->
    <ng-template #tableContentTemplate>
      <!-- ═══════════════════════════════════════════
           DESKTOP TABLE VIEW + PAGINATION
           ═══════════════════════════════════════════ -->
      <div class="ds-list__table-container" data-testid="ds-list-table" *ngIf="!cardsOnly">
      <table class="ds-list__table" [class.ds-list__table--resizable]="resizableColumns">
        <thead>
          <tr>
            <th *ngIf="expandable" class="ds-list__expand-th">
              <span class="ds-list__sr-only">{{ expandColumnLabel }}</span>
            </th>
            <th
              *ngFor="let col of columns"
              [style.width]="col.width || null"
              [style.text-align]="col.align"
              [class.ds-list__th--sortable]="col.sortable"
              [class]="col.headerClass"
              (click)="col.sortable && toggleSort(col)"
            >
              <div class="ds-list__th-content">
                <span>{{ col.label }}</span>
                <span *ngIf="col.sortable" class="ds-list__sort-icon">
                  <ng-container *ngIf="sortKey === col.key; else unsorted">
                    <span *ngIf="sortOrder === 'asc'">▲</span>
                    <span *ngIf="sortOrder === 'desc'">▼</span>
                  </ng-container>
                  <ng-template #unsorted>
                    <span class="ds-list__sort-idle">⇅</span>
                  </ng-template>
                </span>
              </div>
              <div
                *ngIf="resizableColumns"
                class="ds-list__col-resizer"
                (mousedown)="onColumnResizeStart($event, col)"
                (touchstart)="onColumnResizeStart($event, col)"
                (click)="$event.stopPropagation()"
                title="Redimensionar coluna"
              ></div>
            </th>
            <th *ngIf="actionsTemplate" class="ds-list__actions-th">
              {{ actionsLabel }}
            </th>
          </tr>
        </thead>
        <!-- ── Skeleton Rows ([skeleton]) ── -->
        <tbody *ngIf="sk.active()" class="ds-sk" aria-busy="true">
          <tr *ngFor="let r of skRows" class="ds-sk-row">
            <td *ngIf="expandable" class="ds-list__expand-td"></td>
            <td *ngFor="let col of columns" [style.width]="col.width || null" [style.text-align]="col.align">
              <span data-sk class="ds-sk-line"></span>
            </td>
            <td *ngIf="actionsTemplate" class="ds-list__actions-td">
              <div class="ds-list__actions-wrapper"><span data-sk class="ds-sk-chip"></span></div>
            </td>
          </tr>
        </tbody>
        <tbody *ngIf="!sk.active()">
          <!-- ── Grouped Rows ── -->
          <ng-container *ngIf="groupBy; else flatRows">
            <ng-container *ngFor="let group of groupedData">
              <tr class="ds-list__group-row">
                <td [attr.colspan]="columnCount" class="ds-list__group-cell">
                  <ng-container *ngIf="groupHeaderTemplate; else defaultGroupHeader">
                    <ng-container
                      *ngTemplateOutlet="
                        groupHeaderTemplate;
                        context: { $implicit: group.key, groupKey: group.key, items: group.items }
                      "
                    ></ng-container>
                  </ng-container>
                  <ng-template #defaultGroupHeader>
                    <div class="ds-list__group-header">
                      <strong>{{ group.key }}</strong>
                      <span class="ds-list__group-count">({{ group.items.length }})</span>
                    </div>
                  </ng-template>
                </td>
              </tr>
              <ng-container *ngFor="let row of group.items; trackBy: _trackByFn">
              <tr
                (click)="onRowClick($event, row)"
                [class.ds-list__row--clickable]="isRowClickable"
                [class.ds-list__row--expanded]="expandable && isExpanded(row)"
              >
                <td *ngIf="expandable" class="ds-list__expand-td">
                  <ng-container *ngTemplateOutlet="expandToggle; context: { $implicit: row }"></ng-container>
                </td>
                <td *ngFor="let col of columns" [style.width]="col.width || null" [style.text-align]="col.align">
                  <ng-container *ngIf="col.cellTemplate; else defaultGroupCell">
                    <ng-container
                      *ngTemplateOutlet="
                        col.cellTemplate;
                        context: { $implicit: resolveValue(row, col.key), row: row }
                      "
                    ></ng-container>
                  </ng-container>
                  <ng-template #defaultGroupCell>{{ resolveValue(row, col.key) }}</ng-template>
                </td>
                <td *ngIf="actionsTemplate" class="ds-list__actions-td">
                  <div class="ds-list__actions-wrapper">
                    <ng-container
                      *ngTemplateOutlet="actionsTemplate; context: { $implicit: row }"
                    ></ng-container>
                  </div>
                </td>
              </tr>
              <tr *ngIf="expandable && isExpanded(row)" class="ds-list__expand-row">
                <td [attr.colspan]="columnCount" class="ds-list__expand-cell">
                  <ng-container *ngTemplateOutlet="expandPanel; context: { $implicit: row }"></ng-container>
                </td>
              </tr>
              </ng-container>
            </ng-container>
          </ng-container>

          <!-- ── Flat Rows (default) ── -->
          <ng-template #flatRows>
            <ng-container *ngFor="let row of sortedPaginatedData; trackBy: _trackByFn">
            <tr
              (click)="onRowClick($event, row)"
              [class.ds-list__row--clickable]="isRowClickable"
              [class.ds-list__row--expanded]="expandable && isExpanded(row)"
            >
              <td *ngIf="expandable" class="ds-list__expand-td">
                <ng-container *ngTemplateOutlet="expandToggle; context: { $implicit: row }"></ng-container>
              </td>
              <td *ngFor="let col of columns" [style.width]="col.width || null" [style.text-align]="col.align">
                <ng-container *ngIf="col.cellTemplate; else defaultCell">
                  <ng-container
                    *ngTemplateOutlet="
                      col.cellTemplate;
                      context: { $implicit: resolveValue(row, col.key), row: row }
                    "
                  ></ng-container>
                </ng-container>
                <ng-template #defaultCell>{{ resolveValue(row, col.key) }}</ng-template>
              </td>
              <td *ngIf="actionsTemplate" class="ds-list__actions-td">
                <div class="ds-list__actions-wrapper">
                  <ng-container
                    *ngTemplateOutlet="actionsTemplate; context: { $implicit: row }"
                  ></ng-container>
                </div>
              </td>
            </tr>
            <tr *ngIf="expandable && isExpanded(row)" class="ds-list__expand-row">
              <td [attr.colspan]="columnCount" class="ds-list__expand-cell">
                <ng-container *ngTemplateOutlet="expandPanel; context: { $implicit: row }"></ng-container>
              </td>
            </tr>
            </ng-container>

            <!-- Empty state -->
            <tr *ngIf="data.length === 0">
              <td [attr.colspan]="columnCount" class="ds-list__empty">
                {{ emptyMessage }}
              </td>
            </tr>
          </ng-template>
        </tbody>
      </table>

      <!-- Desktop Pagination -->
      <div *ngIf="showPagination" class="ds-list__pagination">
        <span class="ds-list__pagination-info">
          Exibindo {{ paginationStart }}–{{ paginationEnd }} de
          {{ serverPagination ? totalRecords : data.length }}
        </span>

        <label *ngIf="pageSizeOptions.length" class="ds-list__page-size">
          <span class="ds-list__page-size-label">{{ pageSizeLabel }}</span>
          <select
            class="ds-list__page-size-select"
            [value]="pageSize"
            (change)="changePageSize(+$any($event.target).value)"
            [attr.aria-label]="pageSizeLabel"
          >
            <option *ngFor="let size of pageSizeOptions" [value]="size" [selected]="size === pageSize">{{ size }}</option>
          </select>
        </label>

        <div *ngIf="totalPages > 1" class="ds-list__pagination-controls">
          <button
            class="ds-list__page-btn"
            [disabled]="currentPage === 1"
            (click)="goToPage(1)"
            aria-label="Primeira página"
          >
            «
          </button>
          <button
            class="ds-list__page-btn"
            [disabled]="currentPage === 1"
            (click)="goToPage(currentPage - 1)"
            aria-label="Página anterior"
          >
            ‹
          </button>

          <ng-container *ngFor="let page of visiblePages">
            <span *ngIf="page === -1" class="ds-list__ellipsis">…</span>
            <button
              *ngIf="page !== -1"
              class="ds-list__page-btn"
              [class.ds-list__page-btn--active]="page === currentPage"
              (click)="goToPage(page)"
              [attr.aria-label]="'Página ' + page"
              [attr.aria-current]="page === currentPage ? 'page' : null"
            >
              {{ page }}
            </button>
          </ng-container>

          <button
            class="ds-list__page-btn"
            [disabled]="currentPage === totalPages"
            (click)="goToPage(currentPage + 1)"
            aria-label="Próxima página"
          >
            ›
          </button>
          <button
            class="ds-list__page-btn"
            [disabled]="currentPage === totalPages"
            (click)="goToPage(totalPages)"
            aria-label="Última página"
          >
            »
          </button>
        </div>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         MOBILE CARD VIEW + INFINITE SCROLL
         ═══════════════════════════════════════════ -->
    <div
      class="ds-list__card-container"
      [class.ds-list__card-container--always]="cardsOnly"
      data-testid="ds-list-cards"
    >
      <!-- ── Skeleton Cards ([skeleton]) ── -->
      <ng-container *ngIf="sk.active(); else mobileContent">
        <div *ngFor="let r of skRows | slice: 0 : 3" class="ds-sk ds-sk-row ds-list__card" aria-busy="true">
          <div class="ds-list__card-header"><span data-sk class="ds-sk-title"></span></div>
          <div class="ds-list__card-body" *ngIf="restColumns.length > 0">
            <div *ngFor="let col of restColumns" class="ds-list__card-field">
              <span class="ds-list__card-label">{{ col.label }}</span>
              <span data-sk class="ds-sk-line"></span>
            </div>
          </div>
        </div>
      </ng-container>
      <ng-template #mobileContent>
      <!-- ── Grouped Mobile View ── -->
      <ng-container *ngIf="groupBy; else flatMobileCards">
        <ng-container *ngFor="let group of mobileGroupedData">
          <div class="ds-list__mobile-group-header">
            <ng-container *ngIf="groupHeaderTemplate; else defaultMobileGroupHeader">
              <ng-container
                *ngTemplateOutlet="
                  groupHeaderTemplate;
                  context: { $implicit: group.key, groupKey: group.key, items: group.items }
                "
              ></ng-container>
            </ng-container>
            <ng-template #defaultMobileGroupHeader>
              <div class="ds-list__group-header">
                <strong>{{ group.key }}</strong>
                <span class="ds-list__group-count">({{ group.items.length }})</span>
              </div>
            </ng-template>
          </div>

          <div
            *ngFor="let row of group.items; trackBy: _trackByFn"
            class="ds-list__card"
            (click)="onRowClick($event, row)"
            [class.ds-list__row--clickable]="isRowClickable"
            [class.ds-list__card--expanded]="expandable && isExpanded(row)"
          >
            <!-- Custom card template -->
            <ng-container *ngIf="cardTemplate; else defaultCardTpl">
              <ng-container
                *ngTemplateOutlet="cardTemplate; context: { $implicit: row }"
              ></ng-container>
            </ng-container>

            <!-- Default card layout (auto-generated from columns) -->
            <ng-template #defaultCardTpl>
              <div class="ds-list__card-header" *ngIf="firstColumn">
                <span class="ds-list__card-title">
                  <ng-container *ngIf="firstColumn.cellTemplate; else defaultTitleCell">
                    <ng-container
                      *ngTemplateOutlet="
                        firstColumn.cellTemplate;
                        context: { $implicit: resolveValue(row, firstColumn.key), row: row }
                      "
                    ></ng-container>
                  </ng-container>
                  <ng-template #defaultTitleCell>{{ resolveValue(row, firstColumn.key) }}</ng-template>
                </span>
              </div>

              <div class="ds-list__card-body" *ngIf="restColumns.length > 0">
                <div *ngFor="let col of restColumns" class="ds-list__card-field">
                  <span class="ds-list__card-label">{{ col.label }}</span>
                  <span class="ds-list__card-value">
                    <ng-container *ngIf="col.cellTemplate; else defaultFieldCell">
                      <ng-container
                        *ngTemplateOutlet="
                          col.cellTemplate;
                          context: { $implicit: resolveValue(row, col.key), row: row }
                        "
                      ></ng-container>
                    </ng-container>
                    <ng-template #defaultFieldCell>{{ resolveValue(row, col.key) }}</ng-template>
                  </span>
                </div>
              </div>

              <div *ngIf="actionsTemplate" class="ds-list__card-actions">
                <ng-container
                  *ngTemplateOutlet="actionsTemplate; context: { $implicit: row }"
                ></ng-container>
              </div>
            </ng-template>
            <ng-container *ngIf="expandable">
              <ng-container *ngTemplateOutlet="cardExpand; context: { $implicit: row }"></ng-container>
            </ng-container>
          </div>
        </ng-container>
      </ng-container>

      <!-- ── Flat Mobile View ── -->
      <ng-template #flatMobileCards>
        <div
          *ngFor="let row of mobileData; trackBy: _trackByFn"
          class="ds-list__card"
          (click)="onRowClick($event, row)"
          [class.ds-list__row--clickable]="isRowClickable"
            [class.ds-list__card--expanded]="expandable && isExpanded(row)"
        >
          <!-- Custom card template -->
          <ng-container *ngIf="cardTemplate; else defaultFlatCardTpl">
            <ng-container
              *ngTemplateOutlet="cardTemplate; context: { $implicit: row }"
            ></ng-container>
          </ng-container>

          <!-- Default card layout -->
          <ng-template #defaultFlatCardTpl>
            <div class="ds-list__card-header" *ngIf="firstColumn">
              <span class="ds-list__card-title">
                <ng-container *ngIf="firstColumn.cellTemplate; else defaultTitleCellFlat">
                  <ng-container
                    *ngTemplateOutlet="
                      firstColumn.cellTemplate;
                      context: { $implicit: resolveValue(row, firstColumn.key), row: row }
                    "
                  ></ng-container>
                </ng-container>
                <ng-template #defaultTitleCellFlat>{{ resolveValue(row, firstColumn.key) }}</ng-template>
              </span>
            </div>

            <div class="ds-list__card-body" *ngIf="restColumns.length > 0">
              <div *ngFor="let col of restColumns" class="ds-list__card-field">
                <span class="ds-list__card-label">{{ col.label }}</span>
                <span class="ds-list__card-value">
                  <ng-container *ngIf="col.cellTemplate; else defaultFieldCellFlat">
                    <ng-container
                      *ngTemplateOutlet="
                        col.cellTemplate;
                        context: { $implicit: resolveValue(row, col.key), row: row }
                      "
                    ></ng-container>
                  </ng-container>
                  <ng-template #defaultFieldCellFlat>{{ resolveValue(row, col.key) }}</ng-template>
                </span>
              </div>
            </div>

            <div *ngIf="actionsTemplate" class="ds-list__card-actions">
              <ng-container
                *ngTemplateOutlet="actionsTemplate; context: { $implicit: row }"
              ></ng-container>
            </div>
          </ng-template>
          <ng-container *ngIf="expandable">
            <ng-container *ngTemplateOutlet="cardExpand; context: { $implicit: row }"></ng-container>
          </ng-container>
        </div>
      </ng-template>

      <!-- Infinite scroll sentinel -->
      <div #scrollSentinel class="ds-list__sentinel" *ngIf="hasMoreMobileData">
        <div class="ds-list__spinner"></div>
        <span>Carregando mais…</span>
      </div>

      <!-- All loaded message -->
      <div
        *ngIf="
          !hasMoreMobileData &&
          mobileData.length > 0 &&
          mobileData.length < data.length === false &&
          data.length > pageSize
        "
        class="ds-list__all-loaded"
      >
        Todos os {{ data.length }} itens carregados
      </div>

      <!-- Empty state -->
      <div *ngIf="data.length === 0" class="ds-list__empty-card">
        {{ emptyMessage }}
      </div>
      </ng-template>
    </div>
  </ng-template>

    <!-- ═══════════════════════════════════════════
         LINHAS EXPANSÍVEIS ([expandable])
         ═══════════════════════════════════════════ -->
    <ng-template #expandToggle let-row>
      <button
        type="button"
        class="ds-list__expand-toggle"
        [class.ds-list__expand-toggle--open]="isExpanded(row)"
        [attr.aria-expanded]="isExpanded(row)"
        [attr.aria-controls]="isExpanded(row) ? expandPanelId(row) : null"
        [attr.aria-label]="isExpanded(row) ? collapseLabel : expandLabel"
        [title]="isExpanded(row) ? collapseLabel : expandLabel"
        data-testid="ds-list-expand-toggle"
        (click)="onToggleClick($event, row)"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </ng-template>

    <ng-template #cardExpand let-row>
      <button
        type="button"
        class="ds-list__card-expand-toggle"
        [class.ds-list__expand-toggle--open]="isExpanded(row)"
        [attr.aria-expanded]="isExpanded(row)"
        [attr.aria-controls]="isExpanded(row) ? expandPanelId(row) : null"
        data-testid="ds-list-expand-toggle"
        (click)="onToggleClick($event, row)"
      >
        <span>{{ isExpanded(row) ? collapseLabel : expandLabel }}</span>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <div *ngIf="isExpanded(row)" class="ds-list__card-expand">
        <ng-container *ngTemplateOutlet="expandPanel; context: { $implicit: row }"></ng-container>
      </div>
    </ng-template>

    <ng-template #expandPanel let-row>
      <ng-container *ngIf="expandContext(row) as ctx">
        <div
          class="ds-list__expand"
          role="region"
          data-testid="ds-list-expand"
          [id]="expandPanelId(row)"
          [attr.aria-label]="expandRegionLabel"
          [attr.aria-busy]="ctx.loading"
        >
          <div class="ds-list__expand-body">
            <ng-container *ngIf="ctx.loading; else expandLoaded">
              <ng-container *ngIf="expandLoadingTemplate; else defaultExpandLoading">
                <ng-container *ngTemplateOutlet="expandLoadingTemplate; context: ctx"></ng-container>
              </ng-container>
              <ng-template #defaultExpandLoading>
                <div class="ds-sk ds-list__expand-loading" data-testid="ds-list-expand-loading">
                  <span data-sk class="ds-sk-title"></span>
                  <span data-sk class="ds-sk-line"></span>
                  <span data-sk class="ds-sk-line"></span>
                  <span data-sk class="ds-sk-line"></span>
                </div>
              </ng-template>
            </ng-container>
            <ng-template #expandLoaded>
              <ng-container *ngIf="ctx.error !== undefined; else expandContent">
                <ng-container *ngIf="expandErrorTemplate; else defaultExpandError">
                  <ng-container *ngTemplateOutlet="expandErrorTemplate; context: ctx"></ng-container>
                </ng-container>
                <ng-template #defaultExpandError>
                  <div class="ds-list__expand-error" role="alert" data-testid="ds-list-expand-error">
                    <span>{{ expandErrorMessage }}</span>
                    <button type="button" class="ds-list__expand-retry" (click)="ctx.reload()">
                      {{ expandRetryLabel }}
                    </button>
                  </div>
                </ng-template>
              </ng-container>
              <ng-template #expandContent>
                <ng-container *ngIf="expandTemplate">
                  <ng-container *ngTemplateOutlet="expandTemplate; context: ctx"></ng-container>
                </ng-container>
              </ng-template>
            </ng-template>
          </div>
          <div *ngIf="expandFooterTemplate" class="ds-list__expand-footer">
            <ng-container *ngTemplateOutlet="expandFooterTemplate; context: ctx"></ng-container>
          </div>
        </div>
      </ng-container>
    </ng-template>
  `,
})
export class ListComponent implements OnChanges, AfterViewInit, OnDestroy {
  /** Estado do skeleton (`[skeleton]`), via host directive. */
  readonly sk = inject(DsSkeletonDirective);
  readonly skRows = DS_SKELETON_ROWS;

  private readonly ngZone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly overlay = inject(Overlay);
  private readonly vcr = inject(ViewContainerRef);
  private overlayRef: OverlayRef | null = null;

  @ViewChild('modalTemplate') private modalTemplate?: TemplateRef<unknown>;
  @ViewChild('tableContentTemplate') private tableContentTemplate?: TemplateRef<unknown>;
  @ViewChild('inlineTitleSlot') private inlineTitleSlot?: ElementRef<HTMLElement>;
  @ViewChild('projectedTitleSlot') private projectedTitleSlot?: ElementRef<HTMLElement>;
  @ViewChild('inlineActionsSlot') private inlineActionsSlot?: ElementRef<HTMLElement>;
  @ViewChild('projectedActionsSlot') private projectedActionsSlot?: ElementRef<HTMLElement>;
  @ViewChild('inlineMaximizeBtn') private inlineMaximizeBtn?: ElementRef<HTMLElement>;

  // ── Inputs ──
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Input() data: any[] = [];
  @Input() pageSize = 10;
  /**
   * Opções de itens por página exibidas no rodapé (padrão 10, 25, 50 e 100). `[]` esconde o seletor.
   * Com `listId`, a escolha fica salva no navegador por grid e é restaurada ao voltar à tela.
   */
  @Input() pageSizeOptions: readonly number[] = DS_LIST_PAGE_SIZE_OPTIONS;
  @Input() pageSizeLabel = 'Por página';
  @Input() trackByKey = 'id';
  @Input() emptyMessage = 'Nenhum registro encontrado.';
  @Input() actionsLabel = 'Ações';

  // Server-side pagination inputs
  @Input() serverPagination = false;
  @Input() totalRecords?: number;

  // Resizable columns & localStorage inputs
  @Input() listId?: string;
  @Input() resizableColumns = false;

  // Grouping & Sorting Inputs
  @Input() groupBy?: string;
  /**
   * Ordem de negócio dos grupos quando `groupBy` está ativo (ex.: `['banking', 'cards', 'broker', 'archived']`).
   * Grupos listados aparecem nessa sequência; os demais vêm depois, na ordem em que surgem nos dados.
   */
  @Input() groupOrder?: readonly string[] | null;
  @Input() sortKey?: string;
  @Input() sortOrder: 'asc' | 'desc' = 'asc';

  // Maximizable & Toolbar inputs
  @Input() maximizable = false;
  @Input() listTitle?: string;
  @Input() listSubtitle?: string;
  @Input() showToolbar = false;

  // ── Linhas expansíveis ──
  /**
   * Liga as linhas expansíveis: cada linha ganha um botão (chevron) e, com `expandOnRowClick`,
   * abre ao clicar na linha. Abaixo da linha aparece um card com `#expandTemplate` (corpo) e
   * `#expandFooterTemplate` (rodapé, para botões e formulários).
   */
  @Input() expandable = false;
  /** `single` (padrão): abrir uma linha fecha a anterior. `multiple`: várias abertas ao mesmo tempo. */
  @Input() expandMode: 'single' | 'multiple' = 'single';
  /** Clicar na linha (fora de botões, links e campos) abre/fecha. `false` = só pelo chevron. */
  @Input() expandOnRowClick = true;
  /**
   * Busca preguiçosa do detalhe, chamada só na primeira vez que a linha abre (e no `reload()`).
   * Sem loader, o contexto recebe a própria linha.
   */
  @Input() expandLoader?: DsListExpandLoader | null;
  /** Guarda o detalhe já buscado enquanto a linha estiver nos dados (reabrir não busca de novo). */
  @Input() expandCache = true;
  @Input() expandLabel = 'Mostrar detalhes';
  @Input() collapseLabel = 'Ocultar detalhes';
  /** Rótulo (só leitor de tela) do cabeçalho da coluna do chevron. */
  @Input() expandColumnLabel = 'Detalhes';
  /** Rótulo (leitor de tela) da região do card expandido. */
  @Input() expandRegionLabel = 'Detalhes do registro';
  @Input() expandErrorMessage = 'Não foi possível carregar os detalhes.';
  @Input() expandRetryLabel = 'Tentar novamente';

  private _isMaximized = false;
  @Input()
  get isMaximized(): boolean {
    return this._isMaximized;
  }
  set isMaximized(val: boolean) {
    if (this._isMaximized !== val) {
      if (val) {
        this.openMaximize();
      } else {
        this.closeMaximize();
      }
    }
  }

  // ── Outputs ──
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() rowClick = new EventEmitter<any>();
  @Output() pageChange = new EventEmitter<number>();
  /** Novo tamanho de página escolhido (ou restaurado do navegador); a página volta para 1. */
  @Output() pageSizeChange = new EventEmitter<number>();
  @Output() sortChange = new EventEmitter<{ key: string; order: 'asc' | 'desc' }>();
  @Output() maximizeChange = new EventEmitter<boolean>();
  /** Uma linha abriu ou fechou (inclusive quando `single` fecha a anterior). */
  @Output() expandChange = new EventEmitter<DsListExpandChange>();

  // ── Content projection ──
  @ContentChildren(ListColumnDirective) columns!: QueryList<ListColumnDirective>;
  @ContentChild('cardTemplate') cardTemplate?: TemplateRef<{ $implicit: unknown }>;
  @ContentChild('actionsTemplate') actionsTemplate?: TemplateRef<{ $implicit: unknown }>;
  @ContentChild('groupHeaderTemplate') groupHeaderTemplate?: TemplateRef<{
    $implicit: string;
    groupKey: string;
    items: any[];
  }>;
  @ContentChild('expandTemplate') expandTemplate?: TemplateRef<DsListExpandContext>;
  @ContentChild('expandFooterTemplate') expandFooterTemplate?: TemplateRef<DsListExpandContext>;
  @ContentChild('expandLoadingTemplate') expandLoadingTemplate?: TemplateRef<DsListExpandContext>;
  @ContentChild('expandErrorTemplate') expandErrorTemplate?: TemplateRef<DsListExpandContext>;

  /** Linhas abertas, por chave (`trackByKey`), na ordem em que abriram. */
  private readonly expanded = new Map<unknown, ExpandEntry>();
  /** Detalhes já buscados (com `expandCache`), por chave. */
  private readonly detailCache = new Map<unknown, unknown>();
  private readonly uid = `ds-list-${++nextListUid}`;

  // ── Pagination state ──
  currentPage = 1;

  // ── Infinite scroll state ──
  mobileLoadedCount = 10;
  private isLoadingMore = false;
  private observer?: IntersectionObserver;

  // ── Sentinel ViewChild with setter (handles *ngIf lifecycle) ──
  @ViewChild('scrollSentinel') set scrollSentinelRef(ref: ElementRef | undefined) {
    if (ref) {
      this.setupObserver(ref.nativeElement);
    } else {
      this.disconnectObserver();
    }
  }

  // ── Lifecycle ──

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['listId'] && this.listId) {
      this.restorePageSize();
    }
    if (changes['data']) {
      this.pruneExpanded();
      if (!this.serverPagination) {
        this.currentPage = 1;
      }
      this.mobileLoadedCount = this.pageSize;
    }
  }

  private columnsSub?: Subscription;

  ngAfterViewInit(): void {
    setTimeout(() => this.restoreColumnWidths(), 0);
    if (this.columns) {
      this.columnsSub = this.columns.changes.subscribe(() => {
        setTimeout(() => this.restoreColumnWidths(), 0);
      });
    }
  }

  ngOnDestroy(): void {
    this.closeMaximize();
    this.expanded.forEach(e => e.sub?.unsubscribe());
    this.expanded.clear();
    this.columnsSub?.unsubscribe();
    this.disconnectObserver();
  }

  // ── Maximize / Fullscreen logic (CDK Overlay Modal) ──

  toggleMaximize(): void {
    if (this._isMaximized) {
      this.closeMaximize();
    } else {
      this.openMaximize();
    }
  }

  openMaximize(): void {
    if (this._isMaximized || !this.maximizable) return;

    if (!this.modalTemplate) {
      setTimeout(() => this.openMaximize(), 0);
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
      disposeOnNavigation: true,
      panelClass: 'ds-list-modal-overlay-pane',
    });

    const portal = new TemplatePortal(this.modalTemplate, this.vcr);
    this.overlayRef.attach(portal);

    this._isMaximized = true;
    this.maximizeChange.emit(true);
    this.cdr.markForCheck();

    // Mover os botões projetados (CSV, Excel, etc.) para o header do modal
    setTimeout(() => {
      if (this.overlayRef) {
        const overlayEl = this.overlayRef.overlayElement;
        const modalActionsSlot = overlayEl.querySelector('.ds-list-modal__actions-slot');
        const modalTitleSlot = overlayEl.querySelector('.ds-list-modal__title-slot');

        if (modalActionsSlot && this.projectedActionsSlot?.nativeElement) {
          modalActionsSlot.appendChild(this.projectedActionsSlot.nativeElement);
        }
        if (modalTitleSlot && this.projectedTitleSlot?.nativeElement) {
          modalTitleSlot.appendChild(this.projectedTitleSlot.nativeElement);
        }
      }
    }, 0);
  }

  closeMaximize(): void {
    if (!this._isMaximized && !this.overlayRef) return;

    // Restaurar os botões projetados para a toolbar inline
    if (this.projectedActionsSlot?.nativeElement && this.inlineActionsSlot?.nativeElement) {
      if (this.inlineMaximizeBtn?.nativeElement) {
        this.inlineActionsSlot.nativeElement.insertBefore(
          this.projectedActionsSlot.nativeElement,
          this.inlineMaximizeBtn.nativeElement,
        );
      } else {
        this.inlineActionsSlot.nativeElement.appendChild(this.projectedActionsSlot.nativeElement);
      }
    }
    if (this.projectedTitleSlot?.nativeElement && this.inlineTitleSlot?.nativeElement) {
      this.inlineTitleSlot.nativeElement.appendChild(this.projectedTitleSlot.nativeElement);
    }

    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
    }

    this._isMaximized = false;
    this.maximizeChange.emit(false);
    this.cdr.markForCheck();
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscapeKey(event: KeyboardEvent): void {
    if (this._isMaximized) {
      event.preventDefault();
      this.closeMaximize();
    }
  }

  // ── Computed getters ──

  get totalPages(): number {
    const total = this.serverPagination ? this.totalRecords || 0 : this.data.length;
    return Math.ceil(total / this.pageSize);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get sortedData(): any[] {
    const list = [...this.data];
    if (!this.sortKey || this.serverPagination) return list;
    const key = this.sortKey;
    const order = this.sortOrder === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      const valA = this.resolveValue(a, key);
      const valB = this.resolveValue(b, key);
      if (valA == null && valB == null) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;
      if (typeof valA === 'string' && typeof valB === 'string') {
        return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * order;
      }
      return (valA > valB ? 1 : valA < valB ? -1 : 0) * order;
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get paginatedData(): any[] {
    if (this.serverPagination) {
      return this.data;
    }
    const start = (this.currentPage - 1) * this.pageSize;
    return this.sortedData.slice(start, start + this.pageSize);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get sortedPaginatedData(): any[] {
    return this.paginatedData;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get groupedData(): { key: string; items: any[] }[] {
    return this.buildGroups(this.sortedPaginatedData);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get mobileGroupedData(): { key: string; items: any[] }[] {
    return this.buildGroups(this.mobileData);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private buildGroups(rows: any[]): { key: string; items: any[] }[] {
    if (!this.groupBy) return [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const groupsMap = new Map<string, any[]>();
    for (const row of rows) {
      const resolved = this.resolveValue(row, this.groupBy);
      const groupVal = resolved != null && resolved !== '' ? String(resolved) : 'Sem grupo';
      let bucket = groupsMap.get(groupVal);
      if (!bucket) {
        bucket = [];
        groupsMap.set(groupVal, bucket);
      }
      bucket.push(row);
    }
    const groups = Array.from(groupsMap.entries()).map(([key, items]) => ({ key, items }));
    const order = this.groupOrder;
    if (!order || order.length === 0) return groups;
    const rank = new Map<string, number>();
    order.forEach((key, i) => {
      const k = String(key);
      if (!rank.has(k)) rank.set(k, i);
    });
    // sort estável: grupos fora de groupOrder mantêm a ordem de aparição, depois dos listados
    return groups
      .map((g, i) => ({ g, i, r: rank.has(g.key) ? rank.get(g.key)! : order.length }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map((x) => x.g);
  }

  /**
   * Só `cardTemplate`, sem `ds-list-column`: não há tabela para montar, então os cards
   * aparecem também no desktop (sem `<thead>` vazio nem cabeçalho redundante).
   */
  get cardsOnly(): boolean {
    return !!this.cardTemplate && (!this.columns || this.columns.length === 0);
  }

    get columnCount(): number {
    let count = this.columns ? this.columns.length : 0;
    if (this.actionsTemplate) count++;
    if (this.expandable) count++;
    return count;
  }

  get firstColumn(): ListColumnDirective | undefined {
    return this.columns?.first;
  }

  get restColumns(): ListColumnDirective[] {
    if (!this.columns) return [];
    return this.columns.toArray().slice(1);
  }

  get visiblePages(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: number[] = [1];
    if (current > 3) pages.push(-1);
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (current < total - 2) pages.push(-1);
    pages.push(total);
    return pages;
  }

  /** Rodapé aparece com mais de uma página ou quando dá para escolher outro tamanho de página. */
  get showPagination(): boolean {
    if (this.totalPages > 1) return true;
    if (!this.pageSizeOptions.length) return false;
    const total = this.serverPagination ? this.totalRecords || 0 : this.data.length;
    return total > Math.min(...this.pageSizeOptions);
  }

  changePageSize(size: number): void {
    if (!Number.isInteger(size) || size <= 0 || size === this.pageSize) return;
    this.pageSize = size;
    this.currentPage = 1;
    this.mobileLoadedCount = size;
    writeDsListPageSize(this.listId, size);
    this.pageSizeChange.emit(size);
    this.cdr.markForCheck();
  }

  private restorePageSize(): void {
    const saved = readDsListPageSize(this.listId, this.pageSize, this.pageSizeOptions);
    if (saved === this.pageSize) return;
    this.pageSize = saved;
    this.currentPage = 1;
    this.mobileLoadedCount = saved;
    // Na paginação no servidor quem busca é o consumidor: avisa fora do ciclo de detecção atual.
    Promise.resolve().then(() => this.pageSizeChange.emit(saved));
  }

  get hasRowClick(): boolean {
    return this.rowClick.observed;
  }

  /** Linha com cursor de clique: tem `(rowClick)` ou abre ao clicar. */
  get isRowClickable(): boolean {
    return this.hasRowClick || (this.expandable && this.expandOnRowClick);
  }

  get paginationStart(): number {
    const total = this.serverPagination ? this.totalRecords || 0 : this.data.length;
    if (total === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get paginationEnd(): number {
    const total = this.serverPagination ? this.totalRecords || 0 : this.data.length;
    return Math.min(this.currentPage * this.pageSize, total);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get mobileData(): any[] {
    if (this.serverPagination) {
      return this.data;
    }
    return this.data.slice(0, this.mobileLoadedCount);
  }

  get hasMoreMobileData(): boolean {
    if (this.serverPagination) {
      return this.data.length < (this.totalRecords || 0);
    }
    return this.mobileLoadedCount < this.data.length;
  }

  // ── Column Resize & localStorage ──

  onColumnResizeStart(event: MouseEvent | TouchEvent, col: ListColumnDirective): void {
    event.stopPropagation();
    event.preventDefault();

    const clientX = 'touches' in event ? event.touches[0].clientX : event.clientX;
    const th = (event.target as HTMLElement).closest('th');
    if (!th) return;
    const startWidth = th.getBoundingClientRect().width;
    const table = th.closest('table') as HTMLTableElement | null;
    const startTableWidth = table ? table.getBoundingClientRect().width : 0;

    this.ngZone.runOutsideAngular(() => {
      const onMove = (moveEvt: MouseEvent | TouchEvent) => {
        const currentX = 'touches' in moveEvt ? moveEvt.touches[0].clientX : moveEvt.clientX;
        const deltaX = currentX - clientX;
        const newWidth = Math.max(50, Math.round(startWidth + deltaX));
        col.width = `${newWidth}px`;
        th.style.width = `${newWidth}px`;

        // Also update the table total width so other columns keep their sizes
        if (table) {
          const newTableWidth = Math.round(startTableWidth + deltaX);
          table.style.width = `${Math.max(newTableWidth, 300)}px`;
        }
        this.cdr.detectChanges();
      };

      const onEnd = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onEnd);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onEnd);
        this.saveColumnWidths();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onEnd);
      window.addEventListener('touchmove', onMove);
      window.addEventListener('touchend', onEnd);
    });
  }

  private saveColumnWidths(): void {
    if (!this.columns) return;
    const storageKey = `ds-list-col-widths-${this.listId || 'default'}`;
    const widths: Record<string, string> = {};
    for (const col of this.columns.toArray()) {
      if (col.key && col.width) {
        widths[col.key] = col.width;
      }
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(widths));
    } catch {
      // Ignora erro se localStorage estiver inacessível
    }
  }

  private restoreColumnWidths(): void {
    if (!this.columns || this.columns.length === 0) return;
    const storageKey = `ds-list-col-widths-${this.listId || 'default'}`;
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return;
      const widths = JSON.parse(saved) as Record<string, string>;
      for (const col of this.columns.toArray()) {
        if (col.key && widths[col.key]) {
          col.width = widths[col.key];
        }
      }
      this.cdr.markForCheck();
      this.cdr.detectChanges();
    } catch {
      // Ignora erro se json/localStorage falhar
    }
  }

  // ── Actions ──

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.pageChange.emit(page);
  }

  toggleSort(col: ListColumnDirective): void {
    if (!col.sortable || !col.key) return;
    if (this.sortKey === col.key) {
      this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = col.key;
      this.sortOrder = 'asc';
    }
    this.currentPage = 1;
    this.sortChange.emit({ key: this.sortKey, order: this.sortOrder });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onRowClick(event: MouseEvent, row: any): void {
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea, label, [role="button"], [contenteditable="true"], .row-actions, .ds-list__actions-td, .ds-list__actions-wrapper, .ds-list__actions, .ds-list__card-actions, .ds-list__expand')) {
      return;
    }
    if (this.expandable && this.expandOnRowClick && !hasTextSelection()) {
      this.toggleRow(row);
    }
    this.rowClick.emit(row);
  }

  // ── Linhas expansíveis ──

  isExpanded(row: unknown): boolean {
    return this.expanded.has(this.rowKey(row));
  }

  /** Abre ou fecha a linha. */
  toggleRow(row: unknown): void {
    if (this.isExpanded(row)) this.collapseRow(row);
    else this.expandRow(row);
  }

  /** Abre a linha (no modo `single`, fecha a que estava aberta) e busca o detalhe se preciso. */
  expandRow(row: unknown): void {
    if (!this.expandable || row == null) return;
    const key = this.rowKey(row);
    if (this.expanded.has(key)) return;
    if (this.expandMode === 'single') {
      for (const entry of [...this.expanded.values()]) this.collapseRow(entry.ctx.row);
    }
    const entry: ExpandEntry = { loaded: false, ctx: undefined as unknown as DsListExpandContext };
    entry.ctx = {
      $implicit: undefined,
      detail: undefined,
      row,
      loading: false,
      error: undefined,
      reload: () => this.reloadRow(entry.ctx.row),
      collapse: () => this.collapseRow(entry.ctx.row),
    };
    this.expanded.set(key, entry);
    this.load(key, entry, false);
    this.expandChange.emit({ row, expanded: true });
    this.cdr.markForCheck();
  }

  /** Fecha a linha e cancela a busca em andamento. */
  collapseRow(row: unknown): void {
    const key = this.rowKey(row);
    const entry = this.expanded.get(key);
    if (!entry) return;
    entry.sub?.unsubscribe();
    this.expanded.delete(key);
    this.expandChange.emit({ row: entry.ctx.row, expanded: false });
    this.cdr.markForCheck();
  }

  /** Fecha todas as linhas abertas. */
  collapseAll(): void {
    for (const entry of [...this.expanded.values()]) this.collapseRow(entry.ctx.row);
  }

  /** Busca o detalhe da linha aberta de novo, ignorando o cache. */
  reloadRow(row: unknown): void {
    const key = this.rowKey(row);
    this.detailCache.delete(key);
    const entry = this.expanded.get(key);
    if (entry) this.load(key, entry, true);
  }

  /** Esquece os detalhes guardados (todos ou de uma linha); linhas abertas não mudam. */
  clearExpandCache(row?: unknown): void {
    if (row === undefined) this.detailCache.clear();
    else this.detailCache.delete(this.rowKey(row));
  }

  expandContext(row: unknown): DsListExpandContext | null {
    return this.expanded.get(this.rowKey(row))?.ctx ?? null;
  }

  expandPanelId(row: unknown): string {
    return `${this.uid}-expand-${String(this.rowKey(row)).replace(/[^\w-]/g, '_')}`;
  }

  onToggleClick(event: Event, row: unknown): void {
    event.stopPropagation();
    this.toggleRow(row);
  }

  private rowKey(row: unknown): unknown {
    if (row && typeof row === 'object') {
      const key = (row as Record<string, unknown>)[this.trackByKey];
      if (key != null) return key;
    }
    return row;
  }

  private load(key: unknown, entry: ExpandEntry, force: boolean): void {
    entry.sub?.unsubscribe();
    entry.sub = undefined;
    const ctx = entry.ctx;
    if (!this.expandLoader) {
      this.applyDetail(entry, ctx.row);
      return;
    }
    if (!force && this.expandCache && this.detailCache.has(key)) {
      this.applyDetail(entry, this.detailCache.get(key));
      return;
    }
    ctx.loading = true;
    ctx.error = undefined;
    let source: Observable<unknown>;
    try {
      const result = this.expandLoader(ctx.row);
      source = isObservable(result)
        ? result
        : result && typeof (result as PromiseLike<unknown>).then === 'function'
          ? from(result as PromiseLike<unknown>)
          : of(result);
    } catch (err) {
      ctx.loading = false;
      ctx.error = err ?? new Error('expandLoader');
      this.cdr.markForCheck();
      return;
    }
    let settled = false;
    entry.sub = source.pipe(take(1)).subscribe({
      next: detail => {
        settled = true;
        if (this.expandCache) this.detailCache.set(key, detail);
        this.applyDetail(entry, detail);
      },
      error: (err: unknown) => {
        settled = true;
        ctx.loading = false;
        ctx.error = err ?? new Error('expandLoader');
        this.cdr.markForCheck();
      },
      complete: () => {
        if (settled) return;
        // Completou sem valor: mostra o card vazio em vez de carregar para sempre.
        this.applyDetail(entry, undefined);
      },
    });
  }

  private applyDetail(entry: ExpandEntry, detail: unknown): void {
    const ctx = entry.ctx;
    ctx.$implicit = detail;
    ctx.detail = detail;
    ctx.loading = false;
    ctx.error = undefined;
    entry.loaded = true;
    this.cdr.markForCheck();
  }

  /** Dados novos: fecha linhas que saíram e atualiza a referência das que ficaram. */
  private pruneExpanded(): void {
    if (!this.expanded.size && !this.detailCache.size) return;
    const current = new Map<unknown, unknown>();
    for (const row of this.data ?? []) current.set(this.rowKey(row), row);
    for (const [key, entry] of [...this.expanded.entries()]) {
      const row = current.get(key);
      if (row === undefined) {
        entry.sub?.unsubscribe();
        this.expanded.delete(key);
        // Fora do ciclo de detecção atual (estamos no ngOnChanges).
        const closed = entry.ctx.row;
        queueMicrotask(() => this.expandChange.emit({ row: closed, expanded: false }));
      } else {
        entry.ctx.row = row;
        if (!this.expandLoader) this.applyDetail(entry, row);
      }
    }
    for (const key of [...this.detailCache.keys()]) {
      if (!current.has(key)) this.detailCache.delete(key);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resolveValue(row: any, key: string): any {
    if (!row || !key) return undefined;
    if (key.includes('.')) {
      return key.split('.').reduce((acc, part) => acc && acc[part], row);
    }
    return row[key];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _trackByFn(_: number, item: any): any {
    return item ? item[this.trackByKey] ?? item : _;
  }

  // ── Intersection Observer for Infinite Scroll ──

  private setupObserver(sentinelEl: HTMLElement): void {
    this.disconnectObserver();
    this.observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && !this.isLoadingMore && this.hasMoreMobileData) {
          this.loadMoreMobile();
        }
      },
      { rootMargin: '100px' }
    );
    this.observer.observe(sentinelEl);
  }

  private disconnectObserver(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = undefined;
    }
  }

  private loadMoreMobile(): void {
    this.isLoadingMore = true;
    this.mobileLoadedCount += this.pageSize;
    this.isLoadingMore = false;
  }
}

function hasTextSelection(): boolean {
  try {
    return (globalThis.getSelection?.()?.toString().length ?? 0) > 0;
  } catch {
    return false;
  }
}
