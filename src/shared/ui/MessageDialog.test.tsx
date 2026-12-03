import { screen, userEvent } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { MessageDialog } from './MessageDialog';

const onClose = jest.fn();

const renderDialog = (visible = true, options?: Parameters<typeof renderWithProviders>[1]) =>
  renderWithProviders(
    <MessageDialog
      visible={visible}
      title="Biometrics are not set up"
      message="Set up Face ID in your device settings."
      closeLabel="OK"
      onClose={onClose}
    />,
    options,
  );

beforeEach(() => {
  onClose.mockClear();
});

describe('MessageDialog', () => {
  it('shows the title, the message and one button', async () => {
    await renderDialog();

    expect(screen.getByRole('header', { name: 'Biometrics are not set up' })).toBeVisible();
    expect(screen.getByText('Set up Face ID in your device settings.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'OK' })).toBeVisible();
  });

  it('shows nothing when it is not visible', async () => {
    await renderDialog(false);

    expect(screen.queryByRole('header', { name: 'Biometrics are not set up' })).toBeNull();
  });

  it('closes with the button', async () => {
    const user = userEvent.setup();
    await renderDialog();

    await user.press(screen.getByRole('button', { name: 'OK' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the area around the dialog is tapped', async () => {
    const user = userEvent.setup();
    await renderDialog();

    // The area around the dialog is hidden from screen readers while the dialog is open (the
    // dialog is modal), so it is looked up with `hidden`. It is the first of the two.
    const [area, button] = screen.getAllByRole('button', { name: 'OK', hidden: true });
    expect(area).not.toBe(button);
    await user.press(area!);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders in the dark theme', async () => {
    await renderDialog(true, { scheme: 'dark' });

    expect(screen.getByRole('header', { name: 'Biometrics are not set up' })).toBeVisible();
  });
});
