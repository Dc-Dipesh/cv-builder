import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { PartialDateInput } from './partial-date-field';

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <PartialDateInput label="Start" value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

const pickMonth = async (name: string) => {
  await userEvent.click(screen.getByLabelText('Start: month'));
  await userEvent.click(await screen.findByRole('option', { name }));
};
const value = () => screen.getByRole('status').textContent;

it('accepts a year on its own', async () => {
  render(<Harness initial="" />);
  await userEvent.type(screen.getByLabelText('Start: year'), '2o19');
  expect(value()).toBe('2019'.slice(0, 1) + '19');
  await userEvent.clear(screen.getByLabelText('Start: year'));
  await userEvent.type(screen.getByLabelText('Start: year'), '2019');
  expect(value()).toBe('2019');
});

it('remembers a month chosen before the year', async () => {
  render(<Harness initial="" />);
  await pickMonth('May');
  expect(value()).toBe('');
  await userEvent.type(screen.getByLabelText('Start: year'), '2021');
  expect(value()).toBe('2021-05');
});

it('can drop the month again', async () => {
  render(<Harness initial="2021-05" />);
  expect(screen.getByLabelText('Start: month')).toHaveTextContent('May');
  await pickMonth('No month');
  expect(value()).toBe('2021');
});
