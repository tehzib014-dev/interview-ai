const { z } = require("zod");

const interviewRequestSchema = z.object({
    jobDescription: z.string().trim().min(20, "Job description must be at least 20 characters").max(5000, "Job description is too long"),
    selfDescription: z.string().trim().max(5000, "Self description is too long").optional().default("")
}).strict();

module.exports = { interviewRequestSchema };