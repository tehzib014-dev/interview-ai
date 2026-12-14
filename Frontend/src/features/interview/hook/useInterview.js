import {
  generateInterviewReport,
  getInterviewReportById,
  getAllInterviewReports,
  generateResumePdf
} from "../services/interview.api";
import { useCallback, useContext, useState } from "react";
import { InterviewContext } from "../interview.context.js";
import { getApiErrorMessage } from "../../apiError";


export const useInterview = () => {
  const context = useContext(InterviewContext);

  if (!context) {
    throw new Error("useInterview must be used within an InterviewProvider");
  }

  const { loading, setLoading, report, setReport, reports, setReports } =
    context;
  const [error, setError] = useState("");

  const generateReport = async ({
    jobDescription,
    selfDescription,
    resumeFile,
  }) => {
    setLoading(true);
    setError("");
    let response = null;
    try {
      response = await generateInterviewReport({
        jobDescription,
        selfDescription,
        resumeFile,
      });
      setReport(response.interviewReport);
    } catch (requestError) {
      setError(await getApiErrorMessage(requestError, "Unable to generate your interview plan."));
    } finally {
      setLoading(false);
    }

    return response?.interviewReport ?? null;
  };

  const getReportById = useCallback(async (interviewId) => {
    setLoading(true);
    setError("");
    let response = null;
    try {
      response = await getInterviewReportById(interviewId);
      setReport(response.interviewReport);
    } catch (requestError) {
      setError(await getApiErrorMessage(requestError, "Unable to load this report."));
    } finally {
      setLoading(false);
    }
    return response?.interviewReport ?? null;
  }, [setLoading, setReport]);

  const getReports = useCallback(async () => {
    setLoading(true);
    setError("");
    let response = null;
    try {
      response = await getAllInterviewReports();
      setReports(response.interviewReports);
    } catch (requestError) {
      setError(await getApiErrorMessage(requestError, "Unable to load your reports."));
    } finally {
      setLoading(false);
    }
    return response?.interviewReports ?? [];
  }, [setLoading, setReports]);

  const getResumePdf = async (interviewReportId) => {
    setLoading(true);
    setError("");
    try {
      const response = await generateResumePdf({interviewReportId});
      const url = window.URL.createObjectURL(new Blob([response], { type: "application/pdf"}));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `resume_${interviewReportId}.pdf`)
      document.body.appendChild(link)
      link.click()
    } catch (requestError) {
      setError(await getApiErrorMessage(requestError, "Unable to generate the PDF."));
    } finally {
      setLoading(false)
    }
  }

  return {
    loading,
    error,
    report,
    reports,
    generateReport,
    getReportById,
    getReports,
    getResumePdf,
  };
};
