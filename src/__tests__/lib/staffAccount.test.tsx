import { act, renderHook } from '@testing-library/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import useAuth from '@/hooks/useAuth';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };

jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('@/lib/firebase', () => ({ auth: {} }));
jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/admin/urun-ekle',
}));

const authObserver = jest.mocked(onAuthStateChanged);
const observedUser = (email: string): User => ({ email } as User);

beforeEach(() => {
  jest.clearAllMocks();
  authObserver.mockReturnValue(jest.fn());
});

test('a signed-in visitor cannot access the product management screen', () => {
  const { result } = renderHook(() => useAuth(true));
  const observer = authObserver.mock.calls[0][1] as (user: User) => void;

  act(() => observer(observedUser('visitor@example.invalid')));

  expect(result.current).toMatchObject({ user: null, loading: false });
  expect(mockReplace).toHaveBeenCalledWith('/giris');
});

test('the account matching the Firestore staff rule can access the management screen', () => {
  const { result } = renderHook(() => useAuth(true));
  const observer = authObserver.mock.calls[0][1] as (user: User) => void;
  const staff = observedUser('kuyumculukakturk@gmail.com');

  act(() => observer(staff));

  expect(result.current).toMatchObject({ user: staff, loading: false });
  expect(mockReplace).not.toHaveBeenCalled();
});
