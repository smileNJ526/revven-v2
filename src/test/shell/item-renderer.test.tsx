/**
 * ItemRenderer resolution tests — the CCM resolver's discrimination logic.
 *
 * Covers the reviewer-flagged host semantics: the SDK documents
 * render.host as "client" | "remote" (the Compass port used "system"),
 * so remote-hosted cache misses must reach DynamicComponentHost under
 * either token, and client-hosted misses must fall back to detail.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const useOpenMock = vi.fn();
const useComponentMock = vi.fn(() => ({ Component: null, loading: true, error: null }));

vi.mock('@ai4b-team/fsaos-gateway-sdk', () => ({
  useOpen: (...args: unknown[]) => useOpenMock(...args),
  useComponent: (...args: unknown[]) => useComponentMock(...args),
}));

// RevsFsaosChat drags in the whole chat stack — stub it out.
vi.mock('@/components/v2/revs/RevsFsaosChat', () => ({
  RevsFsaosChat: () => <div data-testid="revs-chat" />,
}));

import { ItemRenderer, isRemoteHost } from '@/shell/ItemRenderer';

function envelope(render: Record<string, unknown> | undefined, extra: Record<string, unknown> = {}) {
  return {
    item_id: 'i1',
    item_path: '/root/x/thing',
    item_name: 'Thing',
    item_type: 'file',
    render,
    compatible_components: [],
    ...extra,
  };
}

function open(env: unknown) {
  useOpenMock.mockReturnValue({ data: env, isLoading: false, error: null });
}

beforeEach(() => {
  useOpenMock.mockReset();
  useComponentMock.mockClear();
});

describe('isRemoteHost', () => {
  it('accepts both the SDK token and the Compass legacy token', () => {
    expect(isRemoteHost('remote')).toBe(true);
    expect(isRemoteHost('system')).toBe(true);
    expect(isRemoteHost('client')).toBe(false);
    expect(isRemoteHost(null)).toBe(false);
    expect(isRemoteHost(undefined)).toBe(false);
  });
});

describe('ItemRenderer resolution', () => {
  it('remote host + cache miss loads the remote bundle (SDK "remote" token)', () => {
    open(envelope({
      render_mode: 'ccm',
      framework: 'react',
      view_component_id: '00000000-0000-0000-0000-00000000dead',
      view_component_path: '/root/system/components/foo',
      host: 'remote',
    }));
    render(<ItemRenderer path="/root/x/thing" />);
    // DynamicComponentHost mounted -> its loading state, fed by useComponent
    expect(screen.getByText('Loading component…')).toBeInTheDocument();
    expect(useComponentMock).toHaveBeenCalledWith('/root/x/thing');
  });

  it('legacy "system" host still loads the remote bundle', () => {
    open(envelope({
      render_mode: 'ccm',
      framework: 'react',
      view_component_id: '00000000-0000-0000-0000-00000000dead',
      view_component_path: '/root/system/components/foo',
      host: 'system',
    }));
    render(<ItemRenderer path="/root/x/thing" />);
    expect(screen.getByText('Loading component…')).toBeInTheDocument();
  });

  it('client host + cache miss falls back to the detail view', () => {
    open(envelope({
      render_mode: 'ccm',
      framework: 'react',
      view_component_id: '00000000-0000-0000-0000-00000000dead',
      view_component_path: null,
      host: 'client',
    }));
    render(<ItemRenderer path="/root/x/thing" />);
    expect(screen.getAllByText("Thing").length).toBeGreaterThan(0); // RevvenItemDetail
    expect(useComponentMock).not.toHaveBeenCalled();
  });

  it('cache hit mounts the bundled native component', () => {
    // Chat canonical UUID from native-component-uuids.json -> RevvenChatView
    open(envelope({
      render_mode: 'ccm',
      framework: 'react',
      view_component_id: 'ab7f5389-12b6-4865-9a6c-82d7708f94d7',
      view_component_path: '/root/system/views/chat',
      host: 'client',
    }, { item_type: 'channel' }));
    render(<ItemRenderer path="/root/x/thing" />);
    expect(screen.getByTestId('revs-chat')).toBeInTheDocument();
  });

  it('null view_component_id falls back to the detail view', () => {
    open(envelope({ render_mode: 'ccm', framework: 'react', view_component_id: null, view_component_path: null, host: null }));
    render(<ItemRenderer path="/root/x/thing" />);
    expect(screen.getAllByText("Thing").length).toBeGreaterThan(0);
  });

  it('non-react framework is refused', () => {
    open(envelope({ render_mode: 'ccm', framework: 'svelte', view_component_id: 'x', view_component_path: null, host: 'client' }));
    render(<ItemRenderer path="/root/x/thing" />);
    expect(screen.getByText('Unsupported framework')).toBeInTheDocument();
  });
});
