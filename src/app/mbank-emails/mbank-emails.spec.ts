import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MbankEmails } from './mbank-emails';
import { MbankRawEmailService } from '../services/mbank-raw-email.service';
import { MbankRawEmail } from '../models/mbank-raw-email';

registerLocaleData(localePl);

describe('MbankEmails', () => {
  const sampleEmails: MbankRawEmail[] = [
    {
      id: 4747,
      messageId: 'msg-4747',
      threadId: 'thr-4747',
      source: 'MBANK',
      subject: 'mBank - powiadomienie e-mail',
      attachmentName: 'Powiadomienie e-mail z 2026-12-01.htm',
      emailDate: '2026-12-02T06:34:22Z',
      status: 'PROCESSED',
      errorMessage: null,
      createdAt: '2026-12-02T06:47:00Z',
      processedAt: '2026-12-02T06:47:57Z',
      spendingsCount: 42,
      balancesCount: 0,
    },
    {
      id: 4748,
      messageId: 'msg-4748',
      threadId: 'thr-4748',
      source: 'MBANK',
      subject: 'mBank - powiadomienie e-mail',
      attachmentName: 'Powiadomienie e-mail z 2026-12-02.htm',
      emailDate: '2026-12-03T06:34:50Z',
      status: 'PROCESSED',
      errorMessage: null,
      createdAt: '2026-12-03T08:54:00Z',
      processedAt: '2026-12-03T08:54:06Z',
      spendingsCount: 12,
      balancesCount: 13,
    },
  ];

  let getAllSpy: ReturnType<typeof vi.fn>;
  let deleteSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getAllSpy = vi.fn(() => of([...sampleEmails]));
    deleteSpy = vi.fn(() =>
      of({ id: 4747, deletedSpendings: 42, deletedBalances: 0, deletedAuthorizations: 0 }),
    );

    await TestBed.configureTestingModule({
      imports: [MbankEmails],
      providers: [
        {
          provide: MbankRawEmailService,
          useValue: {
            getAll: getAllSpy,
            download: vi.fn(),
            delete: deleteSpy,
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not delete when user cancels confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    const fixture = TestBed.createComponent(MbankEmails);
    fixture.detectChanges();
    await fixture.whenStable();

    const deleteBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.danger')!;
    deleteBtn.click();
    fixture.detectChanges();

    expect(deleteSpy).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr').length).toBe(2);
  });

  it('deletes the email and removes it from the table after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const fixture = TestBed.createComponent(MbankEmails);
    fixture.detectChanges();
    await fixture.whenStable();

    const deleteBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.danger')!;
    deleteBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(deleteSpy).toHaveBeenCalledWith(4747);
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('4748');
  });
});
