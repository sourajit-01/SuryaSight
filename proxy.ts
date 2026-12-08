import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";

// Route handlers and pages still verify the authenticated user. The proxy
// only refreshes auth cookies before server components need to read them.
export async function proxy(request: NextRequest) {
  const settings = supabaseConfig();
  if (!settings) return NextResponse.next({ request });
  let response = NextResponse.next({ request });
  const supabase = createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (updates) => {
        for (const {name,value} of updates) request.cookies.set(name,value);
        const previous = response.cookies.getAll();
        response = NextResponse.next({request});
        for (const cookie of previous) response.cookies.set(cookie);
        for (const {name,value,options} of updates) response.cookies.set(name,value,options);
      },
    },
  });
  await supabase.auth.getClaims();
  response.headers.set("Cache-Control","private, no-store");
  return response;
}

export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/settings/:path*", "/reset-password/:path*"] };
