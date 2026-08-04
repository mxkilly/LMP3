// Register page delegates to shared auth page with mode=register
import { redirect } from "next/navigation";

export default function RegisterPage() {
  redirect("/auth/login?mode=register");
}
