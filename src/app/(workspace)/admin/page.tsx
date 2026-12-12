import { redirect } from "next/navigation";

/** The old admin landing only listed links that the sidebar already shows. */
export default function AdminPage() {
  redirect("/dashboard");
}
