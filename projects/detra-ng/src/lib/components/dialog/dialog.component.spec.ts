import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { DialogComponent } from './dialog.component';

@Component({
  standalone: true,
  imports: [DialogComponent],
  template: `
    <ds-dialog
      cardClass="custom-card"
      [isOpen]="open"
      [closeTestId]="'custom-close'"
      (onClose)="closedCount = closedCount + 1"
    >
      <ng-container ngProjectAs="[dsDialogHeader]">
        <div class="test-header">Título</div>
      </ng-container>
      <div class="test-body">Conteúdo rolável</div>
      <ng-container ngProjectAs="[dsDialogFooter]">
        <button type="button" class="test-footer-btn">Salvar</button>
      </ng-container>
    </ds-dialog>
  `,
})
class SlottedHostComponent {
  open = false;
  closedCount = 0;
}

describe('DialogComponent', () => {
  let fixture: ComponentFixture<SlottedHostComponent>;
  let overlayEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SlottedHostComponent],
    }).compileComponents();
    overlayEl = TestBed.inject(OverlayContainer).getContainerElement();
    fixture = TestBed.createComponent(SlottedHostComponent);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('projeta header, body e footer fixo no overlay e alterna maximizar/fechar', fakeAsync(() => {
    fixture.componentInstance.open = true;
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    const shell = overlayEl.querySelector('.ds-dialog-shell') as HTMLElement;
    expect(shell).toBeTruthy();
    expect(shell.classList.contains('custom-card')).toBeTrue();
    expect(shell.querySelector('.ds-dialog__header .test-header')).toBeTruthy();
    expect(shell.querySelector('.ds-dialog__body .test-body')).toBeTruthy();
    expect(shell.querySelector('.ds-dialog__footer .test-footer-btn')).toBeTruthy();

    const maxBtn = shell.querySelector('[data-testid="ds-dialog-maximize"]') as HTMLButtonElement;
    expect(maxBtn).toBeTruthy();
    expect(shell.classList.contains('ds-dialog--maximized')).toBeFalse();

    maxBtn.click();
    fixture.detectChanges();
    expect(shell.classList.contains('ds-dialog--maximized')).toBeTrue();

    maxBtn.click();
    fixture.detectChanges();
    expect(shell.classList.contains('ds-dialog--maximized')).toBeFalse();

    const closeBtn = shell.querySelector('[data-testid="custom-close"]') as HTMLButtonElement;
    closeBtn.click();
    expect(fixture.componentInstance.closedCount).toBe(1);
  }));
});
