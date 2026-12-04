import { fireEvent, render, screen } from '@testing-library/react';
import ImageWithLoader from '@/components/ImageWithLoader';

test('replaces a broken image with a readable message and loads the next source independently', () => {
  const onError = jest.fn();
  const { rerender } = render(<ImageWithLoader alt="Klasik Kolye" src="/broken.jpg" width={300} height={500} onError={onError} />);

  fireEvent.error(screen.getByAltText('Klasik Kolye'));
  expect(onError).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('Görsel yüklenemedi.');
  expect(screen.queryByAltText('Klasik Kolye')).not.toBeInTheDocument();

  rerender(<ImageWithLoader alt="Klasik Kolye" src="/replacement.jpg" width={300} height={500} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  const image = screen.getByAltText('Klasik Kolye');
  const url = new URL(image.getAttribute('src') ?? '', 'https://example.invalid');
  expect(url.searchParams.get('url')).toBe('/replacement.jpg');
});

test('does not cover a primary photo when the optional alternate photo fails', () => {
  const { container } = render(<ImageWithLoader alt="" src="/second.jpg" width={300} height={500} showPlaceholder={false} />);

  fireEvent.error(screen.getByAltText(''));
  expect(container).toBeEmptyDOMElement();
});
