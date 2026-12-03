import { screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { PinPad } from './PinPad';

const onComplete = jest.fn();

// The pad does not keep the digits itself, so the test keeps them like a screen does.
const Harness = ({ disabled = false }: { disabled?: boolean }) => {
  const [value, setValue] = useState('');
  return <PinPad value={value} onChange={setValue} onComplete={onComplete} disabled={disabled} />;
};

const press = async (user: ReturnType<typeof userEvent.setup>, keys: string) => {
  for (const key of keys) {
    await user.press(screen.getByRole('button', { name: key }));
  }
};

beforeEach(() => {
  onComplete.mockClear();
});

describe('PinPad', () => {
  it('shows ten digits and a delete key', async () => {
    await renderWithProviders(<Harness />);

    for (const digit of '0123456789') {
      expect(screen.getByRole('button', { name: digit })).toBeVisible();
    }
    expect(screen.getByRole('button', { name: 'Delete the last digit' })).toBeVisible();
  });

  it('tells screen readers how many digits are in, without saying which', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Harness />);
    expect(screen.getByLabelText('0 of 6 digits entered')).toBeVisible();

    await press(user, '12');

    expect(screen.getByLabelText('2 of 6 digits entered')).toBeVisible();
  });

  it('calls onComplete once, with the whole PIN, on the sixth digit', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Harness />);

    await press(user, '12345');
    expect(onComplete).not.toHaveBeenCalled();
    await press(user, '6');

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('takes no more than six digits', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Harness />);

    await press(user, '1234567');

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('123456');
    expect(screen.getByLabelText('6 of 6 digits entered')).toBeVisible();
  });

  it('deletes the last digit, and does nothing when there is none', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Harness />);
    const remove = () => screen.getByRole('button', { name: 'Delete the last digit' });

    expect(remove()).toBeDisabled();
    await press(user, '123');
    await user.press(remove());

    expect(screen.getByLabelText('2 of 6 digits entered')).toBeVisible();
  });

  it('ignores every key while disabled', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Harness disabled />);

    await press(user, '123456');

    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByLabelText('0 of 6 digits entered')).toBeVisible();
    expect(screen.getByRole('button', { name: '5' })).toBeDisabled();
  });

  it('is in Polish when the language is Polish', async () => {
    await renderWithProviders(<Harness />, { language: 'pl' });

    expect(screen.getByLabelText('Wpisano 0 z 6 cyfr')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Usuń ostatnią cyfrę' })).toBeVisible();
  });

  it('renders in the dark theme', async () => {
    await renderWithProviders(<Harness />, { scheme: 'dark' });

    expect(screen.getByRole('button', { name: '0' })).toBeVisible();
  });
});
