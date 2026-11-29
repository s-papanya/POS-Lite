import { z } from "zod";

export const password = z.string().min(6).max(200);
const role = z.enum(["admin", "member"]);
const displayName = z.string().trim().min(1).max(100);

export const createUserBody = z.object({
  username: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username may contain letters, digits, . _ - only"),
  displayName,
  password,
  role: role.default("member"),
});

export const updateUserBody = z
  .object({
    displayName: displayName.optional(),
    role: role.optional(),
    isActive: z.boolean().optional(),
    password: password.optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to update" });

export const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: password,
});
