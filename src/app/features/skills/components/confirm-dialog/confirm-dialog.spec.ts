import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<ConfirmDialog>;
  let host: HTMLElement;
  let decisions: boolean[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ConfirmDialog);
    fixture.componentRef.setInput('heading', 'Delete “Code Assistant”?');
    fixture.componentRef.setInput('message', 'This cannot be undone.');
    fixture.componentRef.setInput('confirmLabel', 'Delete skill');
    host = fixture.nativeElement as HTMLElement;
    decisions = [];
    fixture.componentInstance.decided.subscribe((value) => decisions.push(value));
    document.body.append(host);
    await fixture.whenStable();
  });

  afterEach(() => host.remove());

  const dialog = () => host.querySelector('dialog') as HTMLDialogElement;
  const button = (text: string) =>
    [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  it('opens as a labelled alert dialog with focus on Cancel', () => {
    expect(dialog().open).toBe(true);
    expect(dialog().getAttribute('role')).toBe('alertdialog');
    expect(host.querySelector(`#${dialog().getAttribute('aria-labelledby')}`)?.textContent).toBe(
      'Delete “Code Assistant”?',
    );
    expect(document.activeElement).toBe(button('Cancel'));
  });

  it('reports a confirmation', () => {
    button('Delete skill').click();

    expect(decisions).toEqual([true]);
    expect(dialog().open).toBe(false);
  });

  it('reports a cancellation, including Escape', () => {
    dialog().close(); // What the browser does on Escape.

    expect(decisions).toEqual([false]);
  });
});
