import type { Role } from "../type/Role";
export interface IUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  staffStatus?: "active" | "pending" | "inactive" | "deleted";
  isEmailVerified: boolean;
  profileImage: string;
  imageCleanupPending?: boolean;
  bio: string;
  dob: string | null;
  createdAt: string;
}
