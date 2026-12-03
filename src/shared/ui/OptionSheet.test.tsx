import { screen, userEvent } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { OptionSheet } from './OptionSheet';

type Choice = 'now' | 'later' | 'never';

const options = [
  { value: 'now', label: 'Now' },
  { value: 'later', label: 'Later' },
  { value: 'never', label: 'Never' },
] as const satisfies readonly { value: Choice; label: string }[];

const onSelect = jest.fn();
const onClose = jest.fn();

const renderSheet = (
  { visible = true, value = 'later' as Choice } = {},
  providers?: Parameters<typeof renderWithProviders>[1],
) =>
  renderWithProviders(
    <OptionSheet
      visible={visible}
      title="Lock after"
      options={[...options]}
      value={value}
      closeLabel="Close"
      onSelect={onSelect}
      onClose={onClose}
    />,
    providers,
  );

beforeEach(() => {
  onSelect.mockClear();
  onClose.mockClear();
});

describe('OptionSheet', () => {
  it('shows the title and every option', async () => {
    await renderSheet();

    expect(screen.getByRole('header', { name: 'Lock after' })).toBeVisible();
    for (const label of ['Now', 'Later', 'Never']) {
      expect(screen.getByRole('radio', { name: label })).toBeVisible();
    }
  });

  it('shows nothing when it is not visible', async () => {
    await renderSheet({ visible: false });

    expect(screen.queryByRole('header', { name: 'Lock after' })).toBeNull();
  });

  it('marks the chosen option as selected, and only that one', async () => {
    await renderSheet({ value: 'later' });

    expect(screen.getByRole('radio', { name: 'Later' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Now' })).not.toBeSelected();
    expect(screen.getByRole('radio', { name: 'Never' })).not.toBeSelected();
  });

  it('chooses an option and closes when it is tapped', async () => {
    const user = userEvent.setup();
    await renderSheet();

    await user.press(screen.getByRole('radio', { name: 'Never' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('never');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without a choice when the area around it is tapped', async () => {
    const user = userEvent.setup();
    await renderSheet();

    // Hidden from screen readers while the sheet is open (the sheet is modal), so it needs `hidden`.
    await user.press(screen.getByRole('button', { name: 'Close', hidden: true }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('still reports a tap on the option that is already chosen, and closes', async () => {
    const user = userEvent.setup();
    await renderSheet({ value: 'later' });

    await user.press(screen.getByRole('radio', { name: 'Later' }));

    expect(onSelect).toHaveBeenCalledWith('later');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders in the dark theme', async () => {
    await renderSheet({}, { scheme: 'dark' });

    expect(screen.getByRole('header', { name: 'Lock after' })).toBeVisible();
  });
});
