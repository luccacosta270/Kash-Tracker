import { createFileRoute } from "@tanstack/react-router";
import UpdatePasswordPage from "@/pages/UpdatePasswordPage";

export const Route = createFileRoute("/update-password")({
  component: UpdatePasswordPage,
});
