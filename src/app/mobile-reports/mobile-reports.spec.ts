import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MobileReports } from './mobile-reports';
import { CategoryMonth, Hygiene, ReportService } from '../services/report.service';
import { shiftMonth } from '../reports/daily-cumulative';

registerLocaleData(localePl);

function currentYm(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

describe('MobileReports', () => {
  let categoryMonthlySpy: ReturnType<typeof vi.fn>;
  let categoryMonthlyDetailsSpy: ReturnType<typeof vi.fn>;
  let hygieneSpy: ReturnType<typeof vi.fn>;

  const cur = currentYm();
  const prev1 = shiftMonth(cur, -1);
  const prev2 = shiftMonth(cur, -2);
  const prev3 = shiftMonth(cur, -3);

  const sampleCategoryData: CategoryMonth[] = [
    { month: prev2, category: 'Jedzenie', total: -800, count: 10, group: 'Dom' },
    { month: prev1, category: 'Jedzenie', total: -1200, count: 12, group: 'Dom' },
    { month: cur, category: 'Jedzenie', total: -600, count: 6, group: 'Dom' },
    { month: prev1, category: 'Transport', total: -300, count: 3, group: 'Komunikacja' },
    { month: cur, category: 'Ukryta', total: -500, count: 2, group: null },
  ];

  const sampleHygiene: Hygiene = {
    uncategorized: 0,
    withoutAccount: 0,
    withoutPln: 0,
    unmappedAccounts: 0,
    unlinkedAuthorizations: 0,
    allegroEmailsWithoutSpending: 0,
    emailsInError: 0,
    duplicates: 0,
    proxyCategories: [],
    uncategorizedSample: [],
    firstMonth: shiftMonth(cur, -10),
    groups: [
      { id: 1, name: 'Dom', color: '#1976d2', sortOrder: 1 },
      { id: 2, name: 'Komunikacja', color: '#43a047', sortOrder: 2 },
    ],
    categoryColors: { Jedzenie: '#e53935' },
    categoryNames: ['Jedzenie', 'Transport', 'Ukryta'],
  };

  beforeEach(async () => {
    localStorage.clear();
    categoryMonthlySpy = vi.fn(() => of(sampleCategoryData));
    categoryMonthlyDetailsSpy = vi.fn(() => of([]));
    hygieneSpy = vi.fn(() => of(sampleHygiene));

    await TestBed.configureTestingModule({
      imports: [MobileReports],
      providers: [
        provideRouter([]),
        {
          provide: ReportService,
          useValue: {
            hygiene: hygieneSpy,
            categoryMonthly: categoryMonthlySpy,
            categoryMonthlyDetails: categoryMonthlyDetailsSpy,
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('loads the last 3 months and renders stacked bars without a table', async () => {
    const fixture = TestBed.createComponent(MobileReports);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(categoryMonthlySpy).toHaveBeenCalledWith(prev2, cur);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelectorAll('.mr__bars .mr__xlabel').length).toBe(3);
    expect(el.querySelectorAll('.mr__bars .mr__seg').length).toBe(5);
  });

  it('shifts the 3-month window back and forward with navigation buttons', async () => {
    const fixture = TestBed.createComponent(MobileReports);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const prevBtn = el.querySelector<HTMLButtonElement>('button[aria-label="Wcześniejszy miesiąc"]')!;
    const nextBtn = el.querySelector<HTMLButtonElement>('button[aria-label="Późniejszy miesiąc"]')!;

    expect(nextBtn.disabled).toBe(true);
    expect(prevBtn.disabled).toBe(false);

    prevBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(categoryMonthlySpy).toHaveBeenLastCalledWith(prev3, prev1);
    expect(nextBtn.disabled).toBe(false);

    nextBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(categoryMonthlySpy).toHaveBeenLastCalledWith(prev2, cur);
    expect(nextBtn.disabled).toBe(true);
  });

  it('shifts the 3-month window on horizontal swipe gestures', async () => {
    const fixture = TestBed.createComponent(MobileReports);
    fixture.detectChanges();
    await fixture.whenStable();

    const swipeEl = (fixture.nativeElement as HTMLElement).querySelector('.mr__swipe')!;

    // Swipe right -> earlier months
    swipeEl.dispatchEvent(
      Object.assign(new Event('touchstart'), { touches: [{ clientX: 50, clientY: 100 }] }),
    );
    swipeEl.dispatchEvent(
      Object.assign(new Event('touchend'), { changedTouches: [{ clientX: 140, clientY: 105 }] }),
    );
    fixture.detectChanges();
    expect(categoryMonthlySpy).toHaveBeenLastCalledWith(prev3, prev1);

    // Swipe left -> newer months
    swipeEl.dispatchEvent(
      Object.assign(new Event('touchstart'), { touches: [{ clientX: 150, clientY: 100 }] }),
    );
    swipeEl.dispatchEvent(
      Object.assign(new Event('touchend'), { changedTouches: [{ clientX: 60, clientY: 105 }] }),
    );
    fixture.detectChanges();
    expect(categoryMonthlySpy).toHaveBeenLastCalledWith(prev2, cur);
  });

  it('respects excluded categories from localStorage and allows toggling them via legend chips', async () => {
    localStorage.setItem('reports.pivot.excludedCategories', JSON.stringify(['Ukryta']));

    const fixture = TestBed.createComponent(MobileReports);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const chips = Array.from(el.querySelectorAll<HTMLButtonElement>('.mr__chips .mr__chip'));
    expect(chips.map((c) => c.textContent?.trim())).toEqual(['Jedzenie', 'Ukryta', 'Transport']);

    const ukrytaChip = chips.find((c) => c.textContent?.trim() === 'Ukryta')!;
    expect(ukrytaChip.classList.contains('mr__chip--off')).toBe(true);
    expect(el.querySelectorAll('.mr__bars .mr__seg').length).toBe(4);

    // Click to re-enable 'Ukryta'
    ukrytaChip.click();
    fixture.detectChanges();
    expect(ukrytaChip.classList.contains('mr__chip--off')).toBe(false);
    expect(el.querySelectorAll('.mr__bars .mr__seg').length).toBe(5);
    expect(JSON.parse(localStorage.getItem('reports.pivot.excludedCategories') ?? '[]')).toEqual([]);

    // Click 'Jedzenie' to exclude it
    const jedzenieChip = chips.find((c) => c.textContent?.trim() === 'Jedzenie')!;
    jedzenieChip.click();
    fixture.detectChanges();
    expect(jedzenieChip.classList.contains('mr__chip--off')).toBe(true);
    expect(el.querySelectorAll('.mr__bars .mr__seg').length).toBe(2);
    expect(JSON.parse(localStorage.getItem('reports.pivot.excludedCategories') ?? '[]')).toEqual(['Jedzenie']);
  });

  it('shows segment details when a bar segment is tapped', async () => {
    const fixture = TestBed.createComponent(MobileReports);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.mr__tip')).toBeNull();

    const firstSeg = el.querySelector<SVGRectElement>('.mr__bars .mr__seg')!;
    firstSeg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    const tip = el.querySelector('.mr__tip');
    expect(tip).not.toBeNull();
    expect(tip?.textContent).toContain('Jedzenie');
  });

  it('draws a previous-year spending line when previous-year data is available', async () => {
    hygieneSpy.mockReturnValue(of({ ...sampleHygiene, firstMonth: shiftMonth(cur, -24) }));
    categoryMonthlySpy.mockImplementation((from: string) => {
      if (from === shiftMonth(prev2, -12)) {
        return of([
          { month: shiftMonth(prev2, -12), category: 'Jedzenie', total: -900, count: 8, group: 'Dom' },
          { month: shiftMonth(prev1, -12), category: 'Jedzenie', total: -1100, count: 9, group: 'Dom' },
          { month: shiftMonth(cur, -12), category: 'Jedzenie', total: -700, count: 5, group: 'Dom' },
        ]);
      }
      return of(sampleCategoryData);
    });

    const fixture = TestBed.createComponent(MobileReports);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.mr__bars .mr__prev-line')).not.toBeNull();
    expect(el.querySelectorAll('.mr__bars .mr__prev-dot').length).toBe(3);
    expect(el.querySelector('.mr__bars .mr__prev-label')?.textContent?.trim()).toBe('poprzedni rok');
  });
});
