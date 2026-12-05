import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import {
  CI_V1_BASE,
  CI_V2_BASE,
  resolveCompetitorBase,
  useCompetitorBasePath,
} from '@/components/competitor-intelligence/basePath';
import { LandingPageCard } from '@/components/competitor-intelligence/LandingPagesTab';
import { CompetitorToolShell } from '@/components/v2/CompetitorToolShell';

/**
 * Competitor Intelligence renders under two shells that share the same page
 * components:
 *  - the original v1 light chrome at /competitor-intelligence
 *  - the v2 dark ToolShell at /v2/tools/competitor-intelligence
 *
 * In-tool navigation must stay within whichever shell the user entered (derived
 * from the current location), and the v2 ToolShell's "Back to Tools" must land
 * on the v2 Tools grid (/v2/tools) — CI itself is now V2Gate-gated, so users
 * viewing it have already cleared the gate and won't dead-end there.
 */

function BaseProbe(): JSX.Element {
  return <div data-testid="base">{useCompetitorBasePath()}</div>;
}

function renderProbeAt(entry: string): void {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <BaseProbe />
    </MemoryRouter>,
  );
}

describe('resolveCompetitorBase', (): void => {
  it('maps the legacy v1 paths to the v1 base', (): void => {
    expect(resolveCompetitorBase('/competitor-intelligence')).toBe(CI_V1_BASE);
    expect(resolveCompetitorBase('/competitor-intelligence/competitors/123')).toBe(CI_V1_BASE);
    expect(resolveCompetitorBase('/competitor-intelligence/emails/42')).toBe(CI_V1_BASE);
  });

  it('maps the v2 tool paths to the v2 base', (): void => {
    expect(resolveCompetitorBase('/v2/tools/competitor-intelligence')).toBe(CI_V2_BASE);
    expect(resolveCompetitorBase('/v2/tools/competitor-intelligence/competitors/123')).toBe(CI_V2_BASE);
    expect(resolveCompetitorBase('/v2/tools/competitor-intelligence/emails/42')).toBe(CI_V2_BASE);
  });

  it('falls back to the v1 base for unrelated paths', (): void => {
    expect(resolveCompetitorBase('/')).toBe(CI_V1_BASE);
    expect(resolveCompetitorBase('/tools')).toBe(CI_V1_BASE);
  });

  it('matches on route boundaries, not raw prefixes', (): void => {
    // A lookalike path must not be treated as the v2 tool mount.
    expect(resolveCompetitorBase('/v2/tools/competitor-intelligence-foo')).toBe(CI_V1_BASE);
  });
});

describe('useCompetitorBasePath', (): void => {
  it('derives the v1 base from a v1 location', (): void => {
    renderProbeAt('/competitor-intelligence/competitors');
    expect(screen.getByTestId('base').textContent).toBe(CI_V1_BASE);
  });

  it('derives the v2 base from a v2 location', (): void => {
    renderProbeAt('/v2/tools/competitor-intelligence/emails/42');
    expect(screen.getByTestId('base').textContent).toBe(CI_V2_BASE);
  });
});

describe('Landing Pages "View Details" navigation', (): void => {
  const page = {
    id: 'lp-1',
    email_id: 'email-123',
    cta_url: 'https://example.com/offer',
    analyzed_at: '2026-01-01T00:00:00.000Z',
  };

  it('stays within the v1 shell', (): void => {
    const navigate = vi.fn();
    render(
      <LandingPageCard
        page={page}
        navigate={navigate}
        competitorBase={CI_V1_BASE}
        getConsistencyColor={() => ''}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
    expect(navigate).toHaveBeenCalledWith(`${CI_V1_BASE}/emails/email-123`);
  });

  it('stays within the v2 shell', (): void => {
    const navigate = vi.fn();
    render(
      <LandingPageCard
        page={page}
        navigate={navigate}
        competitorBase={CI_V2_BASE}
        getConsistencyColor={() => ''}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
    expect(navigate).toHaveBeenCalledWith(`${CI_V2_BASE}/emails/email-123`);
  });
});

describe('CompetitorToolShell back navigation', (): void => {
  it('points "Back to Tools" at the v2 Tools grid (/v2/tools), consistent with other v2 tools', (): void => {
    render(
      <MemoryRouter>
        <CompetitorToolShell>
          <div>child</div>
        </CompetitorToolShell>
      </MemoryRouter>,
    );
    const back = screen.getByRole('link', { name: 'Back to Tools' });
    expect(back).toHaveAttribute('href', '/v2/tools');
  });
});
