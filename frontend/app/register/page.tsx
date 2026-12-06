import { AuthForm } from "@/components/auth-form";
import Link from "next/link";
export default function Page() {
  if (process.env.NEXT_PUBLIC_STATIC_DEMO === "1")
    return (
      <main className="loading-state">
        <Link href="/dashboard">公开演示无需注册，直接进入</Link>
      </main>
    );
  return <AuthForm register />;
}
