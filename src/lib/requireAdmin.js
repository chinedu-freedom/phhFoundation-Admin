import { cookies } from "next/headers";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "hhfoundation-default-fallback-secret-key-12345"
);

/**
 * Verifies the admin_session JWT cookie and ensures the caller has role === "ADMIN".
 * Throws an Error if unauthenticated or unauthorized.
 */
export async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session")?.value;

  if (!token) {
    throw new Error("Unauthorized: Admin session required.");
  }

  const { payload } = await jwtVerify(token, SECRET, {
    algorithms: ["HS256"],
  });

  if (payload?.role !== "ADMIN") {
    throw new Error("Forbidden: Admin access required.");
  }

  return payload;
}
