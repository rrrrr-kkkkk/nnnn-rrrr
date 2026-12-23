import { fireEvent, render, screen } from '@testing-library/react';
import { EmptyState, ErrorState, FilterBar, LoadingState, Pagination } from '../FilterBar';

describe('shared list interface components', () => {
  it('forwards text searches and renders the same filter container for dropdowns', () => {
    const onSearch = jest.fn();
    render(<FilterBar search="alex" onSearch={onSearch} label="Search people"><label>Role<select aria-label="Role"><option>All roles</option></select></label></FilterBar>);
    fireEvent.change(screen.getByRole('searchbox', { name: /Search people/ }), { target: { value: 'alex n' } });
    expect(onSearch).toHaveBeenCalledWith('alex n');
    expect(screen.getByLabelText('Role')).toBeInTheDocument();
  });

  it('exposes loading, empty and retryable error states accessibly', () => {
    const retry = jest.fn();
    render(<><LoadingState label="Loading users" /><EmptyState title="No users" message="Try another filter." /><ErrorState message="The server is offline." onRetry={retry} /></>);
    expect(screen.getByRole('status', { name: 'Loading users' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No users' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('disables pagination boundaries and corrects a page invalidated by a shorter result set', () => {
    const onChange = jest.fn();
    render(<Pagination page={4} pages={2} onChange={onChange} />);
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(2);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
