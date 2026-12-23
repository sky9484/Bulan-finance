import { redirect } from "next/navigation";

/** Portfolio is now the first screen of the app. Old links keep working. */
export default function OldPortfolio() {
  redirect("/app");
}
