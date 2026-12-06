/** Sidebar Menu Management (owner 2026-12-06): GET /me/sidebar and /admin/sidebar-visibility (capability sidebarVisibility). */
import { api } from "./client";

export interface MySidebar {
  role: string;
  /** The menu links hidden for the caller's role (empty = every menu shows). */
  hidden: string[];
}

export interface RoleSidebar {
  role: string;
  portal: string;
  hidden: string[];
  /** The menus that can never be hidden (the portal's home; Platform settings for administrators). */
  protected: string[];
  /** When this role's menus were last changed; null while it has its defaults. */
  updatedAt: string | null;
}

export interface SidebarVisibilityList {
  roles: RoleSidebar[];
  maxHidden: number;
}

export const sidebarVisibilityApi = {
  mine: () => api<MySidebar>("/me/sidebar"),
  list: () => api<SidebarVisibilityList>("/admin/sidebar-visibility"),
  save: (role: string, hidden: string[]) => api<RoleSidebar>(`/admin/sidebar-visibility/${encodeURIComponent(role)}`, { method: "PUT", body: { hidden } }),
  reset: (role: string) => api<RoleSidebar>(`/admin/sidebar-visibility/${encodeURIComponent(role)}`, { method: "DELETE" }),
};
