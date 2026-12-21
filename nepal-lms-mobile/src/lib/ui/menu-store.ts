import { create } from 'zustand';

type PortalMenuState = {
  visible: boolean;
  open: () => void;
  close: () => void;
};

/**
 * Backs `PortalMenu` (`src/components/navigation/portal-menu.tsx`). Mirrors
 * the previous, pre-rebuild app's `SideDrawer` approach: a small
 * Zustand-held `visible` flag driving a modal overlay, NOT a real React
 * Navigation Drawer navigator (that would require nesting every existing
 * Teacher/Staff/Admin route one folder deeper under a drawer group, which
 * would break already-working, device-tested paths for no benefit — this
 * is purely additive UI on top of routes that already exist).
 *
 * Each portal dashboard renders its own `<PortalMenu>` with its own item
 * list and calls `open()` from the header's menu button; visibility is
 * shared through this store rather than portal-local `useState` only
 * because that's the same shape the old `SideDrawer` used, not because
 * more than one dashboard is ever mounted at once.
 */
export const usePortalMenuStore = create<PortalMenuState>((set) => ({
  visible: false,
  open: () => set({ visible: true }),
  close: () => set({ visible: false }),
}));
