import type { Metadata } from "next";
import GoogleWorkspaceClient from "./GoogleWorkspaceClient";

export const metadata: Metadata = { title: "Google Workspace" };

export default function Page() {
  return <GoogleWorkspaceClient />;
}
