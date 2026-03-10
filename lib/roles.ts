export type Role = "admin" | "instructor" | "student";

export interface RoleMeta {
  id: Role;
  label: string;
  description: string;
  defaultRoute: string;
}

export const roleMetas: RoleMeta[] = [
  {
    id: "admin",
    label: "Administrator",
    description: "Manage users, class structure, and platform-wide quality checks.",
    defaultRoute: "/admin",
  },
  {
    id: "instructor",
    label: "Instructor",
    description: "Monitor class learning trends and guide students with tailored plans.",
    defaultRoute: "/instructor",
  },
  {
    id: "student",
    label: "Student",
    description: "Take the diagnostic survey and receive personalized learning guidance.",
    defaultRoute: "/student",
  },
];

export const roleRouteMap: Record<Role, string> = {
  admin: "/admin",
  instructor: "/instructor",
  student: "/student",
};

export function isRole(value: string): value is Role {
  return value === "admin" || value === "instructor" || value === "student";
}
