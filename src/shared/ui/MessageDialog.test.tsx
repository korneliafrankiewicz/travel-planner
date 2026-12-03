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
    expect(screen.getAllByRole('button', { name: 'OK' }).length).toBeGreaterThan(0);
  });

  it('shows nothing when it is not visible', async () => {
    await renderDialog(false);

    expect(screen.queryByRole('header', { name: 'Biometrics are not set up' })).toBeNull();
  });

  it('closes with the button', async () => {
    const user = userEvent.setup();
    await renderDialog();

    // The last "OK" is the button in the dialog; the first is the area around it.
    await user.press(screen.getAllByRole('button', { name: 'OK' }).at(-1)!);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the area around the dialog is tapped', async () => {
    const user = userEvent.setup();
    await renderDialog();

    await user.press(screen.getAllByRole('button', { name: 'OK' })[0]!);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders in the dark theme', async () => {
    await renderDialog(true, { scheme: 'dark' });

    expect(screen.getByRole('header', { name: 'Biometrics are not set up' })).toBeVisible();
  });
});
