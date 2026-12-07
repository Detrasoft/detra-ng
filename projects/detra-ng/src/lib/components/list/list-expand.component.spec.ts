import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { DsListExpandChange, ListComponent } from './list.component';
import { ListColumnDirective } from './list-column.directive';

interface Row {
  id: number;
  name: string;
}

@Component({
  standalone: true,
  imports: [ListComponent, ListColumnDirective],
  template: `
    <ds-list
      [data]="data"
      [expandable]="true"
      [expandLoader]="loader"
      (expandChange)="changes.push($event)"
    >
      <ds-list-column key="name" label="Nome"></ds-list-column>
      <ng-template #expandTemplate let-detail let-row="row">
        <p class="detail">{{ row.name }}: {{ detail }}</p>
      </ng-template>
      <ng-template #expandFooterTemplate let-collapse="collapse">
        <button type="button" class="close-btn" (click)="collapse()">Fechar</button>
      </ng-template>
    </ds-list>
  `,
})
class HostComponent {
  @ViewChild(ListComponent) list!: ListComponent;
  data: Row[] = [
    { id: 1, name: 'Ana' },
    { id: 2, name: 'Bruno' },
    { id: 3, name: 'Carla' },
  ];
  calls: number[] = [];
  pending = new Map<number, Subject<string>>();
  changes: DsListExpandChange[] = [];
  loader = (row: Row) => {
    this.calls.push(row.id);
    const s = new Subject<string>();
    this.pending.set(row.id, s);
    return s;
  };
  resolve(id: number, value: string): void {
    const s = this.pending.get(id)!;
    s.next(value);
    s.complete();
  }
}

describe('ListComponent expandable rows', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  const el = (): HTMLElement => fixture.nativeElement;
  const rows = (): HTMLTableRowElement[] =>
    Array.from(el().querySelectorAll<HTMLTableRowElement>('.ds-list__table tbody tr:not(.ds-list__expand-row)'));

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('adds a chevron column and opens the row on click, loading lazily', () => {
    expect(el().querySelectorAll('.ds-list__expand-th').length).toBe(1);
    expect(host.calls).toEqual([]);

    rows()[0].querySelector('td:nth-child(2)')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.calls).toEqual([1]);
    expect(el().querySelector('[data-testid="ds-list-expand-loading"]')).not.toBeNull();
    const toggle = rows()[0].querySelector<HTMLButtonElement>('.ds-list__expand-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    host.resolve(1, 'detalhe 1');
    fixture.detectChanges();
    expect(el().querySelector('.ds-list__table .detail')!.textContent).toContain('Ana: detalhe 1');
    expect(el().querySelector('[data-testid="ds-list-expand-loading"]')).toBeNull();
    expect(host.changes).toEqual([{ row: host.data[0], expanded: true }]);
  });

  it('single mode closes the previous row; reopening uses the cache', () => {
    host.list.expandRow(host.data[0]);
    host.resolve(1, 'a');
    host.list.expandRow(host.data[1]);
    fixture.detectChanges();
    expect(host.list.isExpanded(host.data[0])).toBeFalse();
    expect(host.list.isExpanded(host.data[1])).toBeTrue();

    host.list.expandRow(host.data[0]);
    fixture.detectChanges();
    expect(host.calls).toEqual([1, 2]);
    expect(el().querySelector('.ds-list__table .detail')!.textContent).toContain('Ana: a');
  });

  it('multiple mode keeps several rows open', () => {
    host.list.expandMode = 'multiple';
    host.list.expandRow(host.data[0]);
    host.list.expandRow(host.data[2]);
    fixture.detectChanges();
    expect(host.list.isExpanded(host.data[0])).toBeTrue();
    expect(el().querySelectorAll('.ds-list__table .ds-list__expand-row').length).toBe(2);
  });

  it('shows the error with retry, and reload fetches again', () => {
    host.list.expandRow(host.data[0]);
    host.pending.get(1)!.error(new Error('boom'));
    fixture.detectChanges();
    const retry = el().querySelector<HTMLButtonElement>('.ds-list__table .ds-list__expand-retry')!;
    expect(retry).not.toBeNull();
    retry.click();
    fixture.detectChanges();
    expect(host.calls).toEqual([1, 1]);
    host.resolve(1, 'ok');
    fixture.detectChanges();
    expect(el().querySelector('.ds-list__table .detail')!.textContent).toContain('ok');
  });

  it('footer buttons get collapse() and clicks inside the card do not toggle the row', () => {
    host.list.expandRow(host.data[0]);
    host.resolve(1, 'x');
    fixture.detectChanges();
    (el().querySelector('.ds-list__table .detail') as HTMLElement).click();
    fixture.detectChanges();
    expect(host.list.isExpanded(host.data[0])).toBeTrue();

    el().querySelector<HTMLButtonElement>('.ds-list__table .close-btn')!.click();
    fixture.detectChanges();
    expect(host.list.isExpanded(host.data[0])).toBeFalse();
  });

  it('closes rows that leave the data (new page)', fakeAsync(() => {
    host.list.expandRow(host.data[0]);
    host.resolve(1, 'x');
    host.data = [{ id: 9, name: 'Zeca' }];
    fixture.detectChanges();
    flushMicrotasks();
    expect(host.list.isExpanded({ id: 1 })).toBeFalse();
    expect(host.changes.at(-1)).toEqual({ row: { id: 1, name: 'Ana' }, expanded: false });
  }));
});
