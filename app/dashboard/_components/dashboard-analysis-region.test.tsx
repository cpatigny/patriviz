import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { DashboardAnalysisRegion } from './dashboard-analysis-region';

describe('DashboardAnalysisRegion', () => {
  it('selects a tab immediately and replaces stale content with a skeleton', () => {
    render(
      <DashboardAnalysisRegion activeAnalysis="performance">
        <section>Ancienne analyse</section>
      </DashboardAnalysisRegion>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Allocation' }));

    expect(screen.getByRole('link', { name: 'Allocation' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByText('Ancienne analyse')).not.toBeInTheDocument();
    expect(
      screen.getByRole('status', {
        name: 'Chargement de l’analyse Allocation',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Allocation' })).toHaveAttribute(
      'href',
      '/dashboard?analysis=allocation#analyses',
    );
  });

  it('does not replace content when the selected tab is clicked again', () => {
    render(
      <DashboardAnalysisRegion activeAnalysis="performance">
        <section>Analyse actuelle</section>
      </DashboardAnalysisRegion>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Performance' }));

    expect(screen.getByText('Analyse actuelle')).toBeVisible();
  });

  it('reveals the new server content when the active analysis changes', () => {
    const { rerender } = render(
      <DashboardAnalysisRegion activeAnalysis="performance">
        <section>Performance actuelle</section>
      </DashboardAnalysisRegion>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Allocation' }));
    rerender(
      <DashboardAnalysisRegion activeAnalysis="allocation">
        <section>Nouvelle allocation</section>
      </DashboardAnalysisRegion>,
    );

    expect(screen.getByText('Nouvelle allocation')).toBeVisible();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('does not restore a stale skeleton when browser navigation changes the active analysis', () => {
    const { rerender } = render(
      <DashboardAnalysisRegion activeAnalysis="performance">
        <section>Performance actuelle</section>
      </DashboardAnalysisRegion>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Allocation' }));
    rerender(
      <DashboardAnalysisRegion activeAnalysis="allocation">
        <section>Allocation actuelle</section>
      </DashboardAnalysisRegion>,
    );
    rerender(
      <DashboardAnalysisRegion activeAnalysis="performance">
        <section>Performance restaurée</section>
      </DashboardAnalysisRegion>,
    );

    expect(screen.getByText('Performance restaurée')).toBeVisible();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
