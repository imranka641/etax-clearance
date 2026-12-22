import { render, screen } from '@testing-library/react';
import NotFoundPage from './NotFoundPage';

test('shows a not found message and a link to the home page', () => {
  render(<NotFoundPage />);

  expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /return to home/i })).toHaveAttribute('href', '/');
});
