import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Reports } from './reports';
import { CategoryMonth, Hygiene, ReportService } from '../services/report.service';
import { shiftMonth } from './daily-cumulative';

registerLocaleData(localePl);

function currentYm(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

describe('Reports pivot previous-year line', () => {
  const cur = currentYm();
  const prev1 = shiftMonth(cur, -1);
  const prevYearCur = shiftMonth(cur, -12);
  const prevYearPrev1 = shiftMonth(prev1, -12);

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
    firstMonth: shiftMonth(cur, -24),
    groups: [],
    categoryColors: {},
    categoryNames: ['Jedzenie', 'Transport'],
  };

  const currentData: CategoryMonth[] = [
    { month: prev1, category: 'Jedzenie', total: -1000, count: 10, group: null },
    { month: cur, category: 'Jedzenie', total: -800, count: 8, group: null },
    { month: cur, category: 'Transport', total: -200, count: 2, group: null },
  ];

  const matData: CategoryMonth[] = [
    { month: prevYearPrev1, category: 'Jedzenie', total: -950, count: 9, group: null },
    { month: prevYearCur, category: 'Jedzenie', total: -1200, count: 11, group: null },
    { month: prevYearCur, category: 'Transport', total: -300, count: 3, group: null },
    ...currentData,
  ];

  let categoryMonthlySpy: ReturnType<typeof vi.fn>;
  let hygieneSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    localStorage.clear();
    categoryMonthlySpy = vi.fn((from: string, to: string) =>
      of(from === shiftMonth(to, -11) ? currentData : matData),
    );
    hygieneSpy = vi.fn(() => of(sampleHygiene));

    await TestBed.configureTestingModule({
      imports: [Reports],
      providers: [
        provideRouter([]),
        {
          provide: ReportService,
          useValue: {
            categoryMonthly: categoryMonthlySpy,
            categoryMonthlyDetails: vi.fn(() => of([])),
            recurring: vi.fn(() => of([])),
            hygiene: hygieneSpy,
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('fetches 12 months back for MAT/previous-year data and draws the previous-year line', async () => {
    const fixture = TestBed.createComponent(Reports);
    fixture.detectChanges();
    await fixture.whenStable();

    const defaultFrom = shiftMonth(cur, -11);
    expect(categoryMonthlySpy).toHaveBeenCalledWith(shiftMonth(defaultFrom, -12), cur);

    const el = fixture.nativeElement as HTMLElement;
    const path = el.querySelector<SVGPathElement>('.pivot-chart .prev-line');
    expect(path).not.toBeNull();
    expect(path?.getAttribute('d')).toContain('M');
    expect(el.querySelectorAll('.pivot-chart .prev-dot').length).toBe(12);
    expect(el.querySelector('.pivot-chart .prev-label')?.textContent?.trim()).toBe('poprzedni rok');
  });

  it('omits previous-year points earlier than firstMonth', async () => {
    hygieneSpy.mockReturnValue(of({ ...sampleHygiene, firstMonth: prevYearCur }));

    const fixture = TestBed.createComponent(Reports);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    // Only the last displayed month (cur) has prevMonth (prevYearCur) >= firstMonth
    expect(el.querySelectorAll('.pivot-chart .prev-dot').length).toBe(1);
  });
});
