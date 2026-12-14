const { z } = require("zod");

const commonPasswords = new Set([
    "password1234",
    "qwerty123456",
    "123456789012",
    "letmein123456",
    "welcome12345",
    "admin1234567",
    "iloveyou1234",
    "changeme1234",
    "monkey123456",
    "dragon123456"
]);

const passwordSchema = z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(128, "Password is too long")
    .refine((password) => !commonPasswords.has(password.toLowerCase()), {
        message: "Choose a less common password"
    });

const registerSchema = z.object({
    username: z.string().trim().min(3, "Username must be at least 3 characters").max(30, "Username is too long"),
    email: z.string().trim().email("Invalid email address"),
    password: passwordSchema
});

const loginSchema = z.object({
    email: z.string().trim().email("Invalid email address"),
    password: z.string().min(1, "Password is required").max(128, "Password is too long")
});

module.exports = { passwordSchema, registerSchema, loginSchema };