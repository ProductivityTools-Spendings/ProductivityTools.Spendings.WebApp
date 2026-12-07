import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Spendings } from './spendings';
import { SpendingService } from '../services/spending.service';
import { AllegroService } from '../services/allegro.service';
import { Spending } from '../models/spending';

registerLocaleData(localePl);

describe('Spendings inline edit focus', () => {
  const sampleSpending: Spending = {
    id: 101,
    rawEmailId: 1,
    operationId: 'op-101',
    operationDate: '2026-12-01',
    operationTime: '12:00',
    operationType: 'Płatność kartą',
    srcAccount: null,
    dstAccount: null,
    amount: -45.5,
    currency: 'PLN',
    amountPln: -45.5,
    fxRate: null,
    fxRateDate: null,
    name: 'Biedronka',
    amountLeft: null,
    amountLeftCurrency: null,
    details: 'Zakupy',
    createdAt: '2026-12-01T12:00:00Z',
    accountId: 1,
    account: 'Konto',
    category: 'Jedzenie',
    note: 'zakupy',
    allegroRawEmailId: null,
    duplicateOf: null,
    detailsUpdatedAt: null,
    refundExpected: false,
    refundSpendingId: null,
    refundOfSpendingId: null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Spendings],
      providers: [
        provideRouter([]),
        {
          provide: SpendingService,
          useValue: {
            getAll: vi.fn(() => of([sampleSpending])),
            getCategories: vi.fn(() => of(['Dom', 'Jedzenie', 'Transport'])),
            updateAnnotations: vi.fn(() => of({ category: 'Jedzenie', note: 'zakupy' })),
          },
        },
        {
          provide: AllegroService,
          useValue: {
            getPurchasesForEmail: vi.fn(() => of([])),
            downloadEmail: vi.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('focuses the note input with cursor at end when clicking the note cell', async () => {
    const fixture = TestBed.createComponent(Spendings);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const noteCell = host.querySelector<HTMLTableCellElement>('tbody td.note.editable')!;
    noteCell.click();

    const input = host.querySelector<HTMLInputElement>('tbody input[data-edit-field="note"]')!;
    expect(input).toBeTruthy();
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(sampleSpending.note!.length);
    expect(input.selectionEnd).toBe(sampleSpending.note!.length);
  });

  it('focuses the category select and opens its picker when clicking the category cell', async () => {
    const showPickerSpy = vi.fn();
    Object.defineProperty(HTMLSelectElement.prototype, 'showPicker', {
      configurable: true,
      writable: true,
      value: showPickerSpy,
    });

    const fixture = TestBed.createComponent(Spendings);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const categoryCell = host.querySelector<HTMLTableCellElement>('tbody td.editable:not(.note)')!;
    categoryCell.click();

    const select = host.querySelector<HTMLSelectElement>('tbody select[data-edit-field="category"]')!;
    expect(select).toBeTruthy();
    expect(document.activeElement).toBe(select);
    expect(select.value).toBe('Jedzenie');
    expect(showPickerSpy).toHaveBeenCalledTimes(1);
  });

  it('exits edit mode when clicking the cancel button without reopening', async () => {
    const fixture = TestBed.createComponent(Spendings);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLTableCellElement>('tbody td.note.editable')!.click();
    expect(host.querySelector('tbody input[data-edit-field="note"]')).toBeTruthy();

    host.querySelector<HTMLButtonElement>('tbody .edit-btn--cancel')!.click();
    fixture.detectChanges();

    expect(host.querySelector('tbody input[data-edit-field="note"]')).toBeNull();
  });

  it('closes the Allegro popup when Escape is pressed', async () => {
    const spendingService = TestBed.inject(SpendingService);
    vi.spyOn(spendingService, 'getAll').mockReturnValue(
      of([{ ...sampleSpending, allegroRawEmailId: 55 }]),
    );

    const fixture = TestBed.createComponent(Spendings);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('tbody .allegro-btn')!.click();
    fixture.detectChanges();
    expect(host.querySelector('.modal-backdrop')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(host.querySelector('.modal-backdrop')).toBeNull();
  });
});
