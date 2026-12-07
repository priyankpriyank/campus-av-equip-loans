import "next-auth";
import "next-auth/jwt";
import type { StaffRole } from "@/lib/types";

declare module "next-auth" {
  interface User {
    id: string;
    username: string;
    name: string;
    role: StaffRole;
  }

  interface Session {
    user: {
      id: string;
      username: string;
      name: string;
      role: StaffRole;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
    role: StaffRole;
  }
}
