import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CategoryDetail, CategoryMonth, Hygiene, ReportService } from '../services/report.service';
import { aggregateMonth, cumulativeShares, donutSlices, elapsedDays, niceStep, shiftMonth } from '../reports/daily-cumulative';
import { resolveCategoryColor } from '../reports/category-colors';
import { aggregateByGroup, categoryGroupMap, groupColor, groupOrder, orderedGroups, toggleGroupExclusion } from '../reports/category-groups';

/** Same localStorage key as the desktop "Wydatki narastająco" section – the category selection is shared. */
const DAILY_EXCLUDED_KEY = 'reports.daily.excludedCategories';
/** Same localStorage keys as the desktop "Wydatki wg kategorii" section. */
const PIVOT_EXCLUDED_KEY = 'reports.pivot.excludedCategories';
const PIVOT_MODE_KEY = 'reports.pivot.mode';

type PivotMode = 'categories' | 'groups';

interface BarLegendItem {
  key: string;
  label: string;
  color: string;
  included: boolean;
  partial: boolean;
  categories: string[];
}

interface BarSeries {
  key: string;
  label: string;
  color: string;
  byMonth: Record<string, number>;
}

interface BarSegment {
  key: string;
  label: string;
  color: string;
  value: number;
  y: number;
  h: number;
}

interface BarColumn {
  month: string;
  shortLabel: string;
  x: number;
  w: number;
  total: number;
  topY: number;
  segments: BarSegment[];
}

interface PrevYearPoint {
  month: string;
  prevMonth: string;
  value: number;
  x: number;
  y: number;
}

function ym(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthShort(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('pl', { month: 'short', year: 'numeric' });
}

function formatMonthRange(from: string, to: string): string {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  const fromDate = new Date(fy, fm - 1, 1);
  const toDate = new Date(ty, tm - 1, 1);
  if (fy === ty) {
    return `${fromDate.toLocaleDateString('pl', { month: 'short' })} – ${toDate.toLocaleDateString('pl', { month: 'short', year: 'numeric' })}`;
  }
  return `${fromDate.toLocaleDateString('pl', { month: 'short', year: 'numeric' })} – ${toDate.toLocaleDateString('pl', { month: 'short', year: 'numeric' })}`;
}

/**
 * Separate reports page for phones:
 * 1. Cumulative spending donut of a month ("Wydatki narastająco") with amounts and legend.
 * 2. Stacked bar chart of spending by category ("Wydatki wg kategorii", without table) for a sliding 3-month window.
 */
@Component({
  selector: 'app-mobile-reports',
  imports: [DecimalPipe, RouterLink],
  templateUrl: './mobile-reports.html',
  styleUrl: './mobile-reports.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileReports implements OnInit {
  private readonly service = inject(ReportService);

  protected readonly currentMonth = ym(new Date());
  protected readonly month = signal(this.currentMonth);
  protected readonly rows = signal<CategoryDetail[]>([]);
  protected readonly hygiene = signal<Hygiene | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Categories unticked in the desktop "Wydatki narastająco" section are left out here too. */
  private readonly excluded = new Set<string>(JSON.parse(localStorage.getItem(DAILY_EXCLUDED_KEY) ?? '[]'));
  /** Categories unticked in "Wydatki wg kategorii" (shared with desktop via localStorage). */
  protected readonly pivotExcluded = signal<Set<string>>(new Set(JSON.parse(localStorage.getItem(PIVOT_EXCLUDED_KEY) ?? '[]')));

  protected readonly isCurrent = computed(() => this.month() === this.currentMonth);
  protected readonly monthLabel = computed(() => {
    const [y, m] = this.month().split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('pl', { month: 'long', year: 'numeric' });
  });
  /** Days included: up to today for the current month, the whole month otherwise. */
  protected readonly elapsed = computed(() => elapsedDays(this.month(), new Date()));

  private readonly ownColors = computed(() => new Map(Object.entries(this.hygiene()?.categoryColors ?? {})));
  private readonly paletteIndex = computed(() => new Map((this.hygiene()?.categoryNames ?? []).map((c, i) => [c, i])));
  protected readonly groups = computed(() => orderedGroups(this.hygiene()?.groups ?? []));
  protected readonly hasGroups = computed(() => this.groups().length > 0);

  // donut geometry (viewBox 0 0 2C 2C)
  protected readonly C = 150;
  private readonly R = 140;
  private readonly r = 80;

  protected readonly slices = computed(() => {
    const monthData = aggregateMonth(this.rows(), this.month());
    const shares = cumulativeShares(monthData, this.elapsed(), this.excluded);
    return donutSlices(shares, (x) => x.value, this.C, this.R, this.r).map((s) => ({
      category: s.item.category,
      value: s.value,
      pct: s.pct,
      path: s.path,
      labelX: s.labelX,
      labelY: s.labelY,
      color: resolveCategoryColor(s.item.category, this.ownColors(), this.paletteIndex()),
    }));
  });

  protected readonly total = computed(() => this.slices().reduce((sum, s) => sum + s.value, 0));

  // --- "Wydatki wg kategorii": sliding 3-month stacked bar chart (no table) ---
  protected readonly catEndMonth = signal(this.currentMonth);
  protected readonly catRows = signal<CategoryMonth[]>([]);
  protected readonly catPrevRows = signal<CategoryMonth[]>([]);
  protected readonly catLoading = signal(false);
  protected readonly catError = signal<string | null>(null);
  protected readonly pivotMode = signal<PivotMode>(localStorage.getItem(PIVOT_MODE_KEY) === 'groups' ? 'groups' : 'categories');
  protected readonly selectedSegment = signal<{ key: string; label: string; color: string; month: string; monthLabel: string; value: number } | null>(null);

  protected readonly catMonths = computed(() => [
    shiftMonth(this.catEndMonth(), -2),
    shiftMonth(this.catEndMonth(), -1),
    this.catEndMonth(),
  ]);
  protected readonly catIsCurrent = computed(() => this.catEndMonth() === this.currentMonth);
  protected readonly catCanGoBack = computed(() => {
    const first = this.hygiene()?.firstMonth;
    return !first || this.catMonths()[0] > first;
  });
  protected readonly catRangeLabel = computed(() => {
    const months = this.catMonths();
    return formatMonthRange(months[0], months[months.length - 1]);
  });

  protected readonly barW = 360;
  protected readonly barH = 250;
  protected readonly barPad = { l: 52, r: 12, t: 24, b: 30 };

  private readonly catPivot = computed(() => {
    const months = this.catMonths();
    const map = new Map<string, { category: string; byMonth: Record<string, number>; total: number; avg: number }>();
    for (const r of this.catRows()) {
      let row = map.get(r.category);
      if (!row) {
        row = { category: r.category, byMonth: {}, total: 0, avg: 0 };
        map.set(r.category, row);
      }
      row.byMonth[r.month] = (row.byMonth[r.month] ?? 0) + r.total;
      row.total += r.total;
    }
    return [...map.values()]
      .map((r) => ({ ...r, avg: months.length ? r.total / months.length : 0 }))
      .sort((a, b) => a.total - b.total);
  });

  protected readonly catBarSeries = computed<BarSeries[]>(() => {
    const excluded = this.pivotExcluded();
    if (this.pivotMode() === 'groups' && this.hasGroups()) {
      const groupMap = categoryGroupMap(this.catRows());
      const keys = groupOrder(this.groups(), groupMap);
      return aggregateByGroup(this.catPivot(), groupMap, keys, (c) => !excluded.has(c), this.catMonths().length)
        .filter((g) => g.includedCount > 0)
        .map((g) => ({
          key: g.group,
          label: g.label,
          color: groupColor(g.group, this.groups()),
          byMonth: g.byMonth,
        }));
    }
    return this.catPivot()
      .filter((r) => !excluded.has(r.category))
      .map((r) => ({
        key: r.category,
        label: r.category,
        color: resolveCategoryColor(r.category, this.ownColors(), this.paletteIndex()),
        byMonth: r.byMonth,
      }));
  });

  protected readonly catLegendItems = computed<BarLegendItem[]>(() => {
    const excluded = this.pivotExcluded();
    if (this.pivotMode() === 'groups' && this.hasGroups()) {
      const groupMap = categoryGroupMap(this.catRows());
      const keys = groupOrder(this.groups(), groupMap);
      return aggregateByGroup(this.catPivot(), groupMap, keys, (c) => !excluded.has(c), this.catMonths().length).map((g) => ({
        key: g.group,
        label: g.label,
        color: groupColor(g.group, this.groups()),
        included: g.includedCount > 0,
        partial: g.includedCount > 0 && g.includedCount < g.categories.length,
        categories: g.categories.map((c) => c.category),
      }));
    }
    return this.catPivot().map((r) => ({
      key: r.category,
      label: r.category,
      color: resolveCategoryColor(r.category, this.ownColors(), this.paletteIndex()),
      included: !excluded.has(r.category),
      partial: false,
      categories: [r.category],
    }));
  });

  private readonly catPrevYearValues = computed<(number | null)[]>(() => {
    const excluded = this.pivotExcluded();
    const first = this.hygiene()?.firstMonth;
    const byMonth = new Map<string, number>();
    for (const r of this.catPrevRows()) {
      if (excluded.has(r.category)) continue;
      byMonth.set(r.month, (byMonth.get(r.month) ?? 0) + r.total);
    }
    return this.catMonths().map((m) => {
      const prev = shiftMonth(m, -12);
      if (first && prev < first) return null;
      if (!first && !byMonth.has(prev)) return null;
      return byMonth.get(prev) ?? 0;
    });
  });

  private readonly catBarRange = computed(() => {
    let up = 0;
    let down = 0;
    for (const m of this.catMonths()) {
      let neg = 0;
      let pos = 0;
      for (const s of this.catBarSeries()) {
        const v = s.byMonth[m] ?? 0;
        if (v < 0) neg -= v;
        else pos += v;
      }
      up = Math.max(up, neg);
      down = Math.max(down, pos);
    }
    for (const v of this.catPrevYearValues()) {
      if (v === null) continue;
      if (v < 0) up = Math.max(up, -v);
      else down = Math.max(down, v);
    }
    return { up: Math.max(up, 1), down };
  });

  protected barY(value: number): number {
    const { up, down } = this.catBarRange();
    const h = this.barH - this.barPad.t - this.barPad.b;
    return this.barPad.t + ((up + value) / (up + down)) * h;
  }

  protected readonly barTicks = computed(() => {
    const { up, down } = this.catBarRange();
    const step = niceStep(up + down, 4);
    const ticks: { y: number; value: number }[] = [];
    for (let v = 0; v <= up + 1e-9; v += step) ticks.push({ y: this.barY(-v), value: -v });
    for (let v = step; v <= down + 1e-9; v += step) ticks.push({ y: this.barY(v), value: v });
    return ticks;
  });

  protected readonly catBars = computed<BarColumn[]>(() => {
    const months = this.catMonths();
    const n = Math.max(months.length, 1);
    const slot = (this.barW - this.barPad.l - this.barPad.r) / n;
    const w = Math.min(56, slot * 0.6);
    const zero = this.barY(0);
    return months.map((m, i) => {
      let upTop = zero;
      let downBottom = zero;
      let total = 0;
      const segments: BarSegment[] = [];
      for (const s of this.catBarSeries()) {
        const v = s.byMonth[m] ?? 0;
        if (!v) continue;
        total += v;
        const h = Math.abs(this.barY(v) - zero);
        if (v < 0) {
          upTop -= h;
          segments.push({ key: s.key, label: s.label, color: s.color, value: v, y: upTop, h });
        } else {
          segments.push({ key: s.key, label: s.label, color: s.color, value: v, y: downBottom, h });
          downBottom += h;
        }
      }
      return {
        month: m,
        shortLabel: formatMonthShort(m),
        x: this.barPad.l + i * slot + (slot - w) / 2,
        w,
        total,
        topY: upTop,
        segments,
      };
    });
  });

  protected readonly catPrevYearPoints = computed<PrevYearPoint[]>(() => {
    const bars = this.catBars();
    const values = this.catPrevYearValues();
    const out: PrevYearPoint[] = [];
    for (let i = 0; i < bars.length; i++) {
      const v = values[i];
      if (v === null) continue;
      const col = bars[i];
      out.push({
        month: col.month,
        prevMonth: shiftMonth(col.month, -12),
        value: v,
        x: col.x + col.w / 2,
        y: this.barY(v),
      });
    }
    return out;
  });

  protected readonly catPrevYearPath = computed(() => {
    const bars = this.catBars();
    const values = this.catPrevYearValues();
    const parts: string[] = [];
    let penDown = false;
    for (let i = 0; i < bars.length; i++) {
      const v = values[i];
      if (v === null) {
        penDown = false;
        continue;
      }
      const x = (bars[i].x + bars[i].w / 2).toFixed(1);
      const y = this.barY(v).toFixed(1);
      parts.push(`${penDown ? 'L' : 'M'}${x},${y}`);
      penDown = true;
    }
    return parts.join(' ');
  });

  protected readonly catPrevYearLast = computed(() => {
    const pts = this.catPrevYearPoints();
    return pts.length ? pts[pts.length - 1] : null;
  });

  private touchStartX: number | null = null;
  private touchStartY: number | null = null;

  ngOnInit(): void {
    this.service.hygiene().subscribe({ next: (h) => this.hygiene.set(h), error: () => {} });
    this.load();
    this.loadCategoryMonthly();
  }

  protected shiftMonth(delta: number): void {
    const next = shiftMonth(this.month(), delta);
    if (next > this.currentMonth) return;
    this.month.set(next);
    this.load();
  }

  protected goToCurrent(): void {
    this.month.set(this.currentMonth);
    this.load();
  }

  protected shiftCatWindow(delta: number): void {
    if (delta < 0 && !this.catCanGoBack()) return;
    const next = shiftMonth(this.catEndMonth(), delta);
    if (next > this.currentMonth) return;
    this.catEndMonth.set(next);
    this.selectedSegment.set(null);
    this.loadCategoryMonthly();
  }

  protected resetCatWindow(): void {
    this.catEndMonth.set(this.currentMonth);
    this.selectedSegment.set(null);
    this.loadCategoryMonthly();
  }

  protected setPivotMode(mode: PivotMode): void {
    this.pivotMode.set(mode);
    localStorage.setItem(PIVOT_MODE_KEY, mode);
    this.selectedSegment.set(null);
  }

  protected toggleLegendItem(item: BarLegendItem): void {
    this.pivotExcluded.update((set) => {
      const next =
        this.pivotMode() === 'groups' && this.hasGroups()
          ? toggleGroupExclusion(set, item.categories)
          : (() => {
              const copy = new Set(set);
              if (copy.has(item.key)) copy.delete(item.key);
              else copy.add(item.key);
              return copy;
            })();
      localStorage.setItem(PIVOT_EXCLUDED_KEY, JSON.stringify([...next]));
      return next;
    });
    if (this.selectedSegment()?.key === item.key) this.selectedSegment.set(null);
  }

  protected setAllPivotCategories(include: boolean): void {
    const next = include ? new Set<string>() : new Set(this.catPivot().map((r) => r.category));
    localStorage.setItem(PIVOT_EXCLUDED_KEY, JSON.stringify([...next]));
    this.pivotExcluded.set(next);
    if (!include) this.selectedSegment.set(null);
  }

  protected toggleSegment(seg: BarSegment, col: BarColumn): void {
    const cur = this.selectedSegment();
    if (cur && cur.key === seg.key && cur.month === col.month) {
      this.selectedSegment.set(null);
      return;
    }
    this.selectedSegment.set({
      key: seg.key,
      label: seg.label,
      color: seg.color,
      month: col.month,
      monthLabel: col.shortLabel,
      value: seg.value,
    });
  }

  protected onCatTouchStart(event: TouchEvent): void {
    if (event.touches.length !== 1) {
      this.touchStartX = null;
      this.touchStartY = null;
      return;
    }
    this.touchStartX = event.touches[0].clientX;
    this.touchStartY = event.touches[0].clientY;
  }

  protected onCatTouchEnd(event: TouchEvent): void {
    if (this.touchStartX === null || this.touchStartY === null || event.changedTouches.length !== 1) return;
    const dx = event.changedTouches[0].clientX - this.touchStartX;
    const dy = event.changedTouches[0].clientY - this.touchStartY;
    this.touchStartX = null;
    this.touchStartY = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    this.shiftCatWindow(dx > 0 ? -1 : 1);
  }

  private load(): void {
    const month = this.month();
    this.loading.set(true);
    this.error.set(null);
    this.service.categoryMonthlyDetails(month, month).subscribe({
      next: (rows) => {
        if (this.month() !== month) return; // stale response after a quick month change
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.message ?? 'Nie udało się pobrać wydatków.');
        this.loading.set(false);
      },
    });
  }

  private loadCategoryMonthly(): void {
    const end = this.catEndMonth();
    const from = shiftMonth(end, -2);
    this.catLoading.set(true);
    this.catError.set(null);
    forkJoin({
      prev: this.service.categoryMonthly(shiftMonth(from, -12), shiftMonth(end, -12)),
      cur: this.service.categoryMonthly(from, end),
    }).subscribe({
      next: ({ prev, cur }) => {
        if (this.catEndMonth() !== end) return; // stale response after a quick window shift
        this.catPrevRows.set(prev);
        this.catRows.set(cur);
        this.catLoading.set(false);
      },
      error: (err) => {
        if (this.catEndMonth() !== end) return;
        this.catError.set(err?.message ?? 'Nie udało się pobrać wydatków wg kategorii.');
        this.catLoading.set(false);
      },
    });
  }
}
