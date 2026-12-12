import { redirect } from "next/navigation";

/** The static flow board was replaced by live reports; keep old links working. */
export default function FlowBoardPage() {
  redirect("/reports");
}
