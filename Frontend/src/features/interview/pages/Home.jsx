import "../style/home.scss";
import {useInterview} from "../hook/useInterview.js"
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import LogoutButton from "../../auth/components/LogoutButton";

const Home = () => {

  const {loading, error, generateReport, reports, getReports} = useInterview();
  const [jobDescription, setJobDescription] = useState("");
  const [selfDescription, setSelfDescription] = useState("");
  const resumeInputRef = useRef()

  const navigate = useNavigate();

  useEffect(() => {
    getReports();
  }, [getReports]);

  const handleGenerateReport = async () => {
    const resumeFile = resumeInputRef.current.files[0];
    const response = await generateReport({jobDescription,selfDescription,resumeFile});

    if (!response?._id) {
      console.error("Interview report was not returned");
      return;
    }

    navigate(`/interview/${response._id}`)
  }
 

  if (loading) {
     return (
      <main className="loading-screen">
        <h1>Loading your interview plan...</h1>
      </main>
     )
  }

  return (
    <main className="home">
      <div className="home-content">
        <header className="home-heading">
          <div className="home-header-actions">
            <LogoutButton />
          </div>
          <p className="eyebrow">A clearer path to your next role</p>
          <h1>
            Create Your Custom <span>Interview Plan</span>
          </h1>
          <p className="home-subtitle">
            Let AI analyze the job requirements and your unique profile to
            <br className="desktop-break" /> build a winning strategy.
          </p>
        </header>

        <section className="interview-card" aria-label="Interview plan details">
          {error && <p role="alert">{error}</p>}
          <div className="interview-input-group">
            <div className="job-panel">
              <div className="section-heading">
                <label htmlFor="jobDescription">Target Job Description</label>
                <span className="required-tag">Required</span>
              </div>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                name="jobDescription"
                id="jobDescription"
                maxLength={5000}
                required
                placeholder={'Paste the full job description here...\ne.g. Senior Frontend Engineer at Google requires proficiency in React, TypeScript, and large-scale system design...'}
              />
              <span className="character-count" aria-live="polite">{jobDescription.length} / 5000 chars</span>
            </div>

            <div className="profile-panel">
              <h2 className="section-heading profile-heading">
                <span>Your Profile</span>
              </h2>

              <div className="input-group resume-group">
                <div className="field-label-row">
                  <label htmlFor="resume">Upload Resume</label>
                  <span className="best-results-tag">Best results</span>
                </div>
                <label className="file-drop-zone" htmlFor="resume">
                  <span className="upload-symbol" aria-hidden="true">↑</span>
                  <span className="upload-title">Click to upload or drag &amp; drop</span>
                  <span className="upload-note">PDF (Max 3MB)</span>
                </label>
                <input
                  ref={resumeInputRef}
                  hidden
                  type="file"
                  id="resume"
                  name="resume"
                  accept=".pdf,application/pdf"
                />
              </div>

              <div className="or-divider"><span>OR</span></div>

              <div className="input-group description-group">
                <label htmlFor="selfDescription">Quick Self-Description</label>
                <textarea
                  value={selfDescription}
                  onChange={(e) => setSelfDescription(e.target.value)}
                  id="selfDescription"
                  name="selfDescription"
                  maxLength={5000}
                  placeholder="Briefly describe your experience, key skills, and years of experience if you don't have a resume handy..."
                />
              </div>

              <p className="profile-hint">
                <span aria-hidden="true">i</span>
                <span>Either a <strong>Resume</strong> or <strong>Self Description</strong> is required to generate a personalized plan.</span>
              </p>
            </div>
          </div>


          <footer className="card-footer">
            <p>AI-powered strategy generation <span>·</span> Approx. 30 sec</p>
            <button
                onClick={handleGenerateReport}
                className="button primary-button" type="button"
                disabled={loading}>
              <span aria-hidden="true">✦</span>
              {loading ? "Generating strategy..." : "Generate My Interview Strategy"}
            </button>
          </footer>
        </section>
        
          {/* Recent Reports List */}
          {reports.length > 0 && (
              <section className="recent-reports">
                <h2>My Recent Interview Plans</h2>
                <ul className="reports-list">
                  {reports.map(report =>(
                    <li key={report._id} className="report-item" onClick={() => navigate(`/interview/${report._id}`)}>
                      <h3> {report.title || 'Untitled Position'} </h3>
                      <p className="report-meta">Generated on {new Date(report.createdAt).toLocaleDateString()} </p>
                      <p className="match-score">Match Score: {report.matchScore}%</p>
                    </li>
                  ))}
                </ul>
              </section>
          )}

        <footer className="page-footer" aria-label="Application footer">
          <span>Interview preparation workspace</span>
        </footer>
      </div>
    </main>
  );
};

export default Home;
