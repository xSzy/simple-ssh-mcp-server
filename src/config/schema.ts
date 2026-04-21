import { z } from "zod";

export const sshHostConfigSchema = z.object({
  host: z.string().min(1, "Host is required"),
  port: z.number().int().min(1).max(65535).optional(),
  username: z.string().min(1, "Username is required"),
  password: z.string().optional(),
  privateKeyPath: z.string().optional(),
  passphrase: z.string().optional(),
}).refine(
  (data) => data.password || data.privateKeyPath,
  { message: "Either password or privateKeyPath must be provided" }
);

export const serverSettingsSchema = z.object({
  sessionTimeoutMinutes: z.number().int().min(1).default(10),
  commandTimeoutSeconds: z.number().int().min(1).default(30),
  defaultPort: z.number().int().min(1).max(65535).default(22),
});

export const serverConfigSchema = z.object({
  hosts: z.record(z.string(), sshHostConfigSchema),
  settings: serverSettingsSchema.optional().default({
    sessionTimeoutMinutes: 10,
    commandTimeoutSeconds: 30,
    defaultPort: 22,
  }),
});
