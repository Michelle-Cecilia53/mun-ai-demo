import { AuthForm } from "@/components/auth-form";
import Link from "next/link";
export default function Page() {
  if (process.env.NEXT_PUBLIC_STATIC_DEMO === "1")
    return (
      <main className="loading-state">
        <Link href="/dashboard">直接进入公开演示</Link>
      </main>
    );
  return <AuthForm />;
}
