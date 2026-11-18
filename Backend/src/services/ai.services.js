const { GoogleGenAI } = require("@google/genai");
const { z } = require("zod")

const ai = new GoogleGenAI({
    apiKey: process.env.GOOGLE_GENAI_API_KEY
})

// const interviewReportSchema = z.object({
//     matchScore: z.number().describe("A score between 0 and 100 indicating how well the candidate's profile matches the job description."),
//     technicalQuestions: z.array(z.object({
//         question: z.string().describe("The technical question can be asked in the interview") ,
//         intention: z.string().describe("The intention of interviewer behind asking this question"),
//         answer: z.string().describe("How to answer the question, what points to cover, what approach to take etc.")
//     })).describe("behavioral questions that can be asked in the interview along with their intention and how to answer them"),
//     behavioralQuestions: z.array(z.object({
//         question: z.string().describe("The technical question can be asked in the interview") ,
//         intention: z.string().describe("The intention of interviewer behind asking this question"),
//         answer: z.string().describe("How to answer the question, what points to cover, what approach to take etc.")
//     })).describe("behavioral questions that can be asked in the interview along with their intention and how to answer them"),
//     skillGaps: z.array(z.object({
//         skill: z.string().describe("The skill which the candidate is lacking"),
//         severity: z.enum(["low", "medium", "high"]).describe("The severity of this skill gap, i.e.")
//     })).describe("List of skill gaps in the candidate's profile along with their severity"),
//     preparationPlan: z.array(z.object({
//         day: z.number().describe("The day number in the preparation plan, starting from 1"),
//         focus: z.string().describe("The main focus of this day in the preparation plan, e.g. data structures, system design, etc."),
//         tasks: z.array(z.string()).describe("list of tasks to be completed on this day in the preparation plan, e.g. read a book, watch a video, solve problems, etc.")
//     })).describe("A day-wise preparation plan for the candidate to follow in order to improve their skills and prepare for the interview effectively")

// })

// 1. Define the report schema
const interviewReportSchema = z.object({
    matchScore: z.number()
        .min(0)
        .max(100)
        .describe("Candidate's match score from 0 to 100."),

    technicalQuestions: z.array(
        z.object({
            question: z.string().describe("A technical interview question."),
            intention: z.string().describe("Why the interviewer asks this question."),
            answer: z.string().describe("Key points and approach for answering.")
        })
    ).describe("Technical interview questions with intentions and suggested answers."),

    behavioralQuestions: z.array(
        z.object({
            question: z.string().describe("A behavioral interview question."),
            intention: z.string().describe("Why the interviewer asks this question."),
            answer: z.string().describe("How the candidate should structure their answer.")
        })
    ).describe("Behavioral interview questions with intentions and suggested answers."),

    skillGaps: z.array(
        z.object({
            skill: z.string().describe("A skill the candidate needs to improve."),
            severity: z.enum(["low", "medium", "high"])
                .describe("Severity of the skill gap.")
        })
    ).describe("Skills missing or requiring improvement."),

    preparationPlan: z.array(
        z.object({
            day: z.number().describe("Preparation day number, starting from 1."),
            focus: z.string().describe("Main topic for the day."),
            tasks: z.array(z.string()).min(2).max(5).describe("Specific tasks to complete.")
        })
    ).describe("A practical day-wise interview preparation plan.")
});

async function generateInterviewReport({ resume, selfDescription, jobDescription }) {

    const prompt = `You are an expert interview coach. You have been given a candidate's resume:${resume}, self-description :${selfDescription}, and a job description:${jobDescription}. Your task is to generate an interview report that includes the following:
    1. A match score between 0 and 100 indicating how well the candidate's profile matches the job description.
    2. A list of technical questions that can be asked in the interview, along with their intention and how to answer them.
    3. A list of behavioral questions that can be asked in the interview, along with their intention and how to answer them.
    4. A list of skill gaps in the candidate's profile, along with their severity (low, medium, high).
    5. A day-wise preparation plan for the candidate to follow in order to improve their skills and prepare for the interview effectively.`

    const response = await ai.interactions.create({
        model: "gemini-3.1-flash-lite",
        input: prompt,
        response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: z.toJSONSchema(interviewReportSchema),
        }
    })

    const report = interviewReportSchema.parse(JSON.parse(response.output_text));
    console.log(JSON.stringify(report,null,2));

    return report;
}

module.exports = { generateInterviewReport };