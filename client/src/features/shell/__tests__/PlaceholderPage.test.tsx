import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PlaceholderPage from '../PlaceholderPage';

describe('scope placeholder pages', () => {
  it('identifies future milestone pages and links back to the dashboard', () => {
    render(<MemoryRouter><PlaceholderPage page="My Requests" milestone="Milestone 2" /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'My Requests' })).toBeInTheDocument();
    expect(screen.getByText('Milestone 2 scope')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to dashboard/ })).toHaveAttribute('href', '/dashboard');
  });

  it('shows restricted access copy without a milestone label', () => {
    render(<MemoryRouter><PlaceholderPage page="Access restricted" milestone="Access denied." /></MemoryRouter>);
    expect(screen.getByText('Your account role does not have access to this area.')).toBeInTheDocument();
    expect(screen.queryByText('Access denied. scope')).not.toBeInTheDocument();
  });
});
