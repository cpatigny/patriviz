import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { FileInput } from '@/components/ui/file-input';

describe('FileInput', () => {
  it('renders a styled file input with the selected file name', () => {
    render(
      <>
        <label htmlFor="csv-file">Fichier CSV</label>
        <FileInput
          id="csv-file"
          accept=".csv,text/csv"
          fileName="positions.csv"
        />
      </>,
    );

    const input = screen.getByLabelText('Fichier CSV');

    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAttribute('accept', '.csv,text/csv');
    expect(screen.getByText('positions.csv')).toBeVisible();
    expect(screen.getByText('CSV')).toBeVisible();
  });

  it('notifies the selected file', () => {
    const onFileChange = jest.fn<(file: File | null) => void>();
    const file = new File(['date;value'], 'valorisations.csv', {
      type: 'text/csv',
    });

    render(
      <>
        <label htmlFor="csv-file">Fichier CSV</label>
        <FileInput id="csv-file" onFileChange={onFileChange} />
      </>,
    );

    fireEvent.change(screen.getByLabelText('Fichier CSV'), {
      target: { files: [file] },
    });

    expect(onFileChange).toHaveBeenCalledWith(file);
  });
});
