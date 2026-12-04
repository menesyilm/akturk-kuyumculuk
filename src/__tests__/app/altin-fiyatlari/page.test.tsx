import { act, render, screen } from '@testing-library/react';
import AltinFiyatlari from '@/app/altin-fiyatlari/page';

const mockEvents = new Map<string, (payload?: unknown) => void>();

jest.mock('socket.io-client', () => ({
  io: () => ({
    on: (name: string, listener: (payload?: unknown) => void) => mockEvents.set(name, listener),
    removeAllListeners: () => mockEvents.clear(),
    disconnect: jest.fn(),
  }),
}));

jest.mock('framer-motion', () => ({
  motion: {
    section: ({ children, className }: { children: React.ReactNode; className: string }) =>
      <section className={className}>{children}</section>,
  },
}));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-04T10:00:00Z') });
});

afterEach(() => {
  jest.useRealTimers();
  mockEvents.clear();
});

test('Canlı requires a fresh valid quote and expires even while the socket stays open', () => {
  render(<AltinFiyatlari />);
  const status = screen.getByRole('status');
  act(() => mockEvents.get('connect')?.());
  expect(status).toHaveTextContent('İlk fiyat bekleniyor');

  act(() => mockEvents.get('price_changed')?.({ data: { ALTIN: { alis: 0, satis: 'geçersiz' } } }));
  expect(status).toHaveTextContent('İlk fiyat bekleniyor');

  act(() => mockEvents.get('price_changed')?.({
    data: { ALTIN: { alis: '1.200,50', satis: '1203.25', kapanis: 1200 } },
    meta: { time: Date.now() },
  }));
  expect(status).toHaveTextContent('Canlı');
  expect(screen.getByText('1.200,50')).toBeInTheDocument();

  act(() => jest.advanceTimersByTime(90_001));
  expect(status).toHaveTextContent('Güncel fiyat bekleniyor');
  expect(screen.getByText('ALTIN · Son bilinen')).toBeInTheDocument();
});
