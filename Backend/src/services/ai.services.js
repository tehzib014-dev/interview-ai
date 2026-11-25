const { GoogleGenAI } = require("@google/genai");
const { z } = require("zod")
const puppeteer = require("puppeteer")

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
    ).describe("A practical day-wise interview preparation plan."),
    title: z.string().describe("The title of the job for which the interview report is generated."),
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


async function generatePdfFromHtml(htmlContent) {
    
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.setContent(htmlContent, {waitUntil: "networkidle0"})

    const pdfBuffer = await page.pdf({ format: "A4", margin: {
        top: "20mm",
        bottom: "20mm",
        left: "15mm",
        right: "15mm"
    }})

    await browser.close()

    return pdfBuffer
}

async function generateResumePdf({resume, selfDescription, jobDescription}) {
    
    const resumePdfSchema = z.object({
        html: z.string().describe("The HTML content of the resume which can be converted to PDF using any library like puppeteer")
    })

    const prompt = `Generate resume for a candidate with the following details:
                        Resume: ${resume}
                        Self Description: ${selfDescription}
                        Job Description: ${jobDescription}

                        the response should be JSON object with a single field "html" which contains the HTML content of the resume which can be converted to PDF usinf any library like puppeteer
                        the resume should be tailored for the given job description and should highlight the candidat's strengths and relevant experience. The HTML content should be well-formatted and structured, making it easy to read and visible.
                        The content of resume should be not sound like it's generated by AI and should be as close as possible to a real human-written resume.
                        you can highlight the content using some colors or different font styles but the overall design should be simple and professional.
                        The content should be ATS friendly, i.e. it should be easily parsable by ATS systems without losing important information.
                        The resume should not be so length, it should ideally be 1-2 pages long when converted to PDF. Focus on quality rather than quantity and make sure to include all the relevant information that can increase the candidate's chances of getting an interview call for the given job description.
                        `

    /*
    const prompt = `Generate resume for a candidate with the following details:
                        Resume: ${resume}
                        Self Description: ${selfDescription}
                        Job Description: ${jobDescription}

                        Act as a professional AI resume writer and remaker. Analyze the candidate's provided resume, self-description, and job description to create a tailored, high-quality resume that presents the candidate's actual strengths, relevant experience, and qualifications effectively.

                        The response should be a JSON object with a single field "html" which contains the complete HTML content of the resume, ready to be converted to PDF using any library like Puppeteer.

                        The resume should be tailored for the given job description and should highlight the candidate's strengths, relevant experience, skills, and qualifications. Organize and prioritize the content according to the target role rather than simply rewriting the original resume.

                        Strict rules:
                        - Use only information provided in the resume and self-description. Never invent experience, skills, achievements, metrics, qualifications, or facts.
                        - Use the job description only to guide relevance and tailoring, not as a source of candidate information.
                        - Improve wording and structure without changing the original meaning or exaggerating the candidate's abilities.
                        - Write naturally, like a real human-written resume. Avoid generic, robotic, AI-sounding language, clichés, and unnecessary corporate jargon.
                        - Keep the resume concise, professional, credible, and ATS-friendly.

                        The HTML content should be well-formatted, structured, and easy to read. You can highlight important content using subtle colors, font styles, or different font weights, but the overall design should remain simple, clean, and professional. Include appropriate CSS styling and print-friendly formatting for PDF generation.`;
    */

    const response = await ai.interactions.create({
        model: "gemini-3.1-flash-lite",
        input: prompt,
        response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: z.toJSONSchema(resumePdfSchema),
        }
    })

    const jsonContent = resumePdfSchema.parse(JSON.parse(response.output_text));
    const pdfBuffer = await generatePdfFromHtml(jsonContent.html);

    return pdfBuffer;
}

module.exports = { generateInterviewReport, generateResumePdf };