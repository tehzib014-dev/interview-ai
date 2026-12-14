const mongoose = require("mongoose")
const pdfParse = require("pdf-parse")
const {generateInterviewReport, generateResumePdf} = require("../services/ai.services");
const interviewReportModel= require("../models/interviewReport.model")
const { interviewRequestSchema } = require("../validation/interview.validation");
const { reserveUsage, releaseUsage } = require("../services/usage.service");




/**
 * @description Controller to generate interview report based in user self description, resume and job description.
 */
async function generateInterviewReportController(req,res){
    const validationResult = interviewRequestSchema.safeParse(req.body);

    if (!validationResult.success) {
        return res.status(400).json({
            message: "Validation failed",
            errors: validationResult.error.issues.map((issue) => ({
                field: issue.path[0] ?? "body",
                message: issue.message
            }))
        });
    }

    const { selfDescription, jobDescription } = validationResult.data;

    if (!req.file && !selfDescription) {
        return res.status(400).json({
            message: "A resume or self description is required."
        });
    }

    let resume = "";
    if (req.file) {
        if (!req.file.buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
            return res.status(400).json({
                message: "The uploaded file is not a valid PDF."
            });
        }

        let resumeParser;
        try {
            resumeParser = new pdfParse.PDFParse({
                data: Uint8Array.from(req.file.buffer),
                stopAtErrors: true,
                isEvalSupported: false,
                maxImageSize: 20_000_000
            });
            const pdfInfo = await resumeParser.getInfo();
            if (pdfInfo.total > 50) {
                return res.status(400).json({
                    message: "The uploaded resume exceeds the 50-page limit."
                });
            }

            const resumeContent = await resumeParser.getText();
            resume = resumeContent.text;
        } catch (error) {
            return res.status(400).json({
                message: "Unable to read the uploaded PDF."
            });
        } finally {
            if (resumeParser) {
                await resumeParser.destroy().catch(() => {});
            }
        }

        if (resume.length > 20000) {
            return res.status(400).json({
                message: "The uploaded resume contains too much text."
            });
        }
    }

    const reservation = await reserveUsage(req.user.id, "ai");
    if (!reservation) {
        return res.status(429).json({
            message: "Your AI usage limit has been reached. Try again later."
        });
    }

    try {
        const interviewReportByAi = await generateInterviewReport({
            resume,
            selfDescription,
            jobDescription
        });

        const interviewReport = await interviewReportModel.create({
            user: req.user.id,
            resume,
            selfDescription,
            jobDescription,
            ...interviewReportByAi
        });

        return res.status(201).json({
            message: "Interview report generated successfully.",
            interviewReport
        });
    } catch (error) {
        if (error.code === "AI_RESPONSE_INVALID") {
            return res.status(502).json({
                message: "The AI provider returned an invalid interview report. Please try again."
            });
        }
        if (error.code === "AI_PROVIDER_ERROR") {
            return res.status(502).json({
                message: "The AI service is temporarily unavailable. Please try again."
            });
        }
        throw error;
    } finally {
        await releaseUsage(req.user.id, reservation);
    }
}


/**
 * @description Controller to get Interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {
    
    const {interviewId} = req.params;

    if (!mongoose.isObjectIdOrHexString(interviewId)) {
        return res.status(400).json({
            message: "Invalid interview report ID."
        })
    }

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id})

    if (!interviewReport){
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


/**
 * @description controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req,res) {
    const interviewReports = await interviewReportModel.find({user: req.user.id}).sort({ createdAt: -1}).select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")
    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


/**
 * @description controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    
    const {interviewReportId} = req.params;

    if (!mongoose.isObjectIdOrHexString(interviewReportId)) {
        return res.status(400).json({
            message: "Invalid interview report ID."
        })
    }

    let reservation;
    try {
        const interviewReport = await interviewReportModel.findOne({
            _id: interviewReportId,
            user: req.user.id
        });

        if (!interviewReport) {
            return res.status(404).json({
                message: "Interview report not found."
            })
        }

        const {resume, jobDescription, selfDescription} = interviewReport;
        reservation = await reserveUsage(req.user.id, "pdf");
        if (!reservation) {
            return res.status(429).json({
                message: "Your generation usage limit has been reached. Try again later."
            });
        }

        const pdfBuffer = await generateResumePdf({resume, jobDescription, selfDescription})

        res.set({
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`
        })

        return res.send(pdfBuffer)
    } catch (error) {
        return res.status(500).json({
            message: "Unable to generate resume PDF."
        })
    } finally {
        if (reservation) {
            await releaseUsage(req.user.id, reservation);
        }
    }
}


module.exports = {generateInterviewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController};