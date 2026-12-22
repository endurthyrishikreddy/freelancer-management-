"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="min-h-10 rounded-full px-3 text-sm text-muted-foreground hover:text-foreground"
      disabled={loading}
      onClick={handleSignOut}
    >
      <LogOut className="h-4 w-4" />
      <span className="hidden sm:inline">{loading ? "Signing out..." : "Sign out"}</span>
    </Button>
  );
}

