import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ListComponent, readDsListPageSize } from './list.component';
import { ListColumnDirective } from './list-column.directive';

@Component({
  standalone: true,
  imports: [ListComponent, ListColumnDirective],
  template: `
    <ds-list [data]="data" [listId]="listId" (pageSizeChange)="sizes.push($event)">
      <ds-list-column key="name" header="Nome"></ds-list-column>
    </ds-list>
  `,
})
class HostComponent {
  @ViewChild(ListComponent) list!: ListComponent;
  data = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
  listId = 'spec-respostas';
  sizes: number[] = [];
}

describe('ListComponent page size', () => {
  let fixture: ComponentFixture<HostComponent>;

  function select(): HTMLSelectElement {
    return fixture.nativeElement.querySelector('.ds-list__page-size-select');
  }

  beforeEach(() => {
    localStorage.removeItem('ds-list-page-size-spec-respostas');
    localStorage.removeItem('ds-list-page-size-spec-relatorios');
  });

  it('offers 10, 25, 50 and 100 and starts at 10', () => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const options = Array.from(select().options).map(o => Number(o.value));
    expect(options).toEqual([10, 25, 50, 100]);
    expect(fixture.componentInstance.list.pageSize).toBe(10);
    expect(fixture.componentInstance.list.paginatedData.length).toBe(10);
  });

  it('persists the choice per grid and restores it on the next visit', fakeAsync(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    select().value = '50';
    select().dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.list.pageSize).toBe(50);
    expect(fixture.componentInstance.list.currentPage).toBe(1);
    expect(fixture.componentInstance.sizes).toEqual([50]);
    expect(readDsListPageSize('spec-respostas')).toBe(50);
    expect(readDsListPageSize('spec-relatorios')).toBe(10);

    const again = TestBed.createComponent(HostComponent);
    again.detectChanges();
    tick();
    expect(again.componentInstance.list.pageSize).toBe(50);
    expect(again.componentInstance.sizes).toEqual([50]);
  }));

  it('ignores stored values that are not among the options', () => {
    localStorage.setItem('ds-list-page-size-spec-respostas', '7');
    expect(readDsListPageSize('spec-respostas')).toBe(10);
    expect(readDsListPageSize(null, 25)).toBe(25);
  });
});
