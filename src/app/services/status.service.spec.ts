import { StatusService } from './status.service';

describe('StatusService', () => {
  let service: StatusService;

  beforeEach(() => {
    service = new StatusService();
  });

  it('starts empty', () => {
    expect(service.current()).toBeNull();
    expect(service.history()).toEqual([]);
  });

  it('keeps a timed operation as a single history row', () => {
    const id = service.start('GET /api/spendings…');
    expect(service.current()?.type).toBe('pending');

    service.success(id, 'GET /api/spendings');

    expect(service.history().length).toBe(1);
    expect(service.history()[0].type).toBe('success');
    expect(service.history()[0].message).toBe('GET /api/spendings');
    expect(service.history()[0].durationMs).toBeGreaterThanOrEqual(0);
    expect(service.current()).toBe(service.history()[0]);
  });

  it('marks a failed operation as an error', () => {
    const id = service.start('GET /api/spendings…');
    service.error(id, 'GET /api/spendings – 500');

    expect(service.current()?.type).toBe('error');
    expect(service.history()[0].type).toBe('error');
  });

  it('puts the newest entry first and caps the history at 50', () => {
    for (let i = 0; i < 60; i++) service.info(`message ${i}`);

    expect(service.history().length).toBe(50);
    expect(service.history()[0].message).toBe('message 59');
    expect(service.current()?.message).toBe('message 59');
  });

  it('clears the history but keeps the current message', () => {
    service.warn('offline');
    service.clearHistory();

    expect(service.history()).toEqual([]);
    expect(service.current()?.message).toBe('offline');
  });
});
