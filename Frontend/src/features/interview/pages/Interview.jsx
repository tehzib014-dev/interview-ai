import "../style/interview.scss";
import { useInterview } from "../hook/useInterview";
import { useParams } from "react-router";
import { useEffect } from "react";
import LogoutButton from "../../auth/components/LogoutButton";

const QuestionList = ({ questions, label, openAll = false }) => (
  <div className="question-list">
    {questions.map((item, index) => (
      <details className="question-item" key={item.question} open={openAll || index === 0}>
        <summary>
          <span className="question-number">{index + 1}</span>
          <span>{item.question}</span>
          <span className="question-toggle" aria-hidden="true">⌄</span>
        </summary>
        <div className="question-detail">
          <p><span className="detail-label intention-label">Intention</span>{item.intention}</p>
          <p><span className="detail-label answer-label">Model answer</span>{item.answer}</p>
        </div>
      </details>
    ))}
    <span className="sr-only">{label}</span>
  </div>
);

const Interview = () => {

  const {report, getReportById, loading, error, getResumePdf } = useInterview();
  const { interviewId } = useParams();

  useEffect(() => {
    if (interviewId) {
      getReportById(interviewId);
    }
  }, [interviewId, getReportById]);

  if (loading || !report) {
    return (
      <main className="loading-screen">
        {error ? <p role="alert">{error}</p> : <h1>Loading your interview plan...</h1>}
      </main>
    )
  }
            <svg width="14" height="14" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M10.6144 17.7956 11.492 15.7854C12.2731 13.9966 13.6789 12.5726 15.4325 11.7942L17.8482 10.7219C18.6162 10.381 18.6162 9.26368 17.8482 8.92277L15.5079 7.88394C13.7092 7.08552 12.2782 5.60881 11.5105 3.75894L10.6215 1.61673C10.2916.821765 9.19319.821767 8.8633 1.61673L7.97427 3.75892C7.20657 5.60881 5.77553 5.60881 3.97685 7.88394L1.63658 8.92277C.868537 9.26368.868536 10.381 1.63658 10.7219L4.0523 11.7942C5.80589 12.5726 7.21171 13.9966 7.99275 15.7854L8.8704 17.7956C9.20776 18.5682 10.277 18.5682 10.6144 17.7956ZM19.4014 22.6899 19.6482 22.1242C20.0882 21.1156 20.8807 20.3125 21.8695 19.8732L22.6299 19.5353C23.0412 19.3526 23.0412 18.7549 22.6299 18.5722L21.9121 18.2532C20.8978 17.8026 20.0911 16.9698 19.6586 15.9269L19.4052 15.3156C19.2285 14.8896 18.6395 14.8896 18.4628 15.3156L18.2094 15.9269C17.777 16.9698 16.9703 16.9698 15.956 18.2532L15.2381 18.5722C14.8269 18.7549 14.8269 19.3526 15.2381 19.5353L15.9985 19.8732C16.9874 20.3125 17.7798 21.1156 18.2198 22.1242L18.4667 22.6899C18.6473 23.104 19.2207 23.104 19.4014 22.6899Z"></path></svg>
  return (
    <main className="interview-page">
      <aside className="interview-sidebar" aria-label="Report sections">
        <p className="sidebar-label">Sections</p>
        <nav className="report-nav">
          <div className="nav-content">
          <a href="#technical-questions"><span className="nav-icon" aria-hidden="true">&lt;&gt;</span>Technical Questions</a>
          <a href="#behavioral-questions"><span className="nav-icon" aria-hidden="true">□</span>Behavioral Questions</a>
          <a href="#roadmap"><span className="nav-icon" aria-hidden="true">↗</span>Road Map</a>
          </div>
          <div className="report-actions">
          <button
            onClick={() => {getResumePdf(interviewId)}}
            className="button primary-button"
            type="button"
            disabled={loading}
            style={{
              display: "flex",
              width: "min(100%, 14rem)",
              minHeight: "2.6rem",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.55rem",
              borderRadius: "6px",
              padding: "0.55rem 0.7rem",
              fontSize: "0.68rem",
              fontWeight: 700,
              lineHeight: 1.3,
              textAlign: "center",
              whiteSpace: "normal",
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
                <path d="M10.6144 17.7956 11.492 15.7854C12.2731 13.9966 13.6789 12.5726 15.4325 11.7942L17.8482 10.7219C18.6162 10.381 18.6162 9.26368 17.8482 8.92277L15.5079 7.88394C13.7092 7.08552 12.2782 5.60881 11.5105 3.75894L10.6215 1.61673C10.2916.821765 9.19319.821767 8.8633 1.61673L7.97427 3.75892C7.20657 5.60881 5.77553 5.60881 3.97685 7.88394L1.63658 8.92277C.868537 9.26368.868536 10.381 1.63658 10.7219L4.0523 11.7942C5.80589 12.5726 7.21171 13.9966 7.99275 15.7854L8.8704 17.7956C9.20776 18.5682 10.277 18.5682 10.6144 17.7956ZM19.4014 22.6899 19.6482 22.1242C20.0882 21.1156 20.8807 20.3125 21.8695 19.8732L22.6299 19.5353C23.0412 19.3526 23.0412 18.7549 22.6299 18.5722L21.9121 18.2532C20.8978 17.8026 20.0911 16.9698 19.6586 15.9269L19.4052 15.3156C19.2285 14.8896 18.6395 14.8896 18.4628 15.3156L18.2094 15.9269C17.777 16.9698 16.9703 16.9698 15.956 18.2532L15.2381 18.5722C14.8269 18.7549 14.8269 19.3526 15.2381 19.5353L15.9985 19.8732C16.9874 20.3125 17.7798 21.1156 18.2198 22.1242L18.4667 22.6899C18.6473 23.104 19.2207 23.104 19.4014 22.6899Z" />
              </svg>
            <span>Download Resume</span>
          </button>
          <LogoutButton />
          </div>
          {error && <p role="alert">{error}</p>}
        </nav>
      </aside>

      <section className="interview-main" aria-label="Interview report">
        <section className="report-section" id="technical-questions">
          <div className="section-title-row">
            <div>
              <h1>Technical Questions</h1>
            </div>
            <span className="section-count">{report.technicalQuestions.length} questions</span>
          </div>
          <QuestionList questions={report.technicalQuestions} label="Technical questions" />
        </section>

        <section className="report-section" id="behavioral-questions">
          <div className="section-title-row">
            <div>
              <h1>Behavioral Questions</h1>
            </div>
            <span className="section-count">{report.behavioralQuestions.length} questions</span>
          </div>
          <QuestionList questions={report.behavioralQuestions} label="Behavioral questions" openAll />
        </section>

        <section className="report-section roadmap-section" id="roadmap">
          <div className="section-title-row">
            <div>
              <h1>Road Map</h1>
            </div>
            <span className="section-count">{report.preparationPlan.length} days</span>
          </div>
          <ol className="roadmap-list">
            {report.preparationPlan.map((day) => (
              <li className="roadmap-day" key={day.day}>
                <div>
                  <div className="roadmap-day-heading">
                    <span className="day-number">Day {day.day}</span>
                    <h3>{day.focus}</h3>
                  </div>
                  <ul>
                    {day.tasks.map((task) => <li key={task}>{task}</li>)}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </section>

      <aside className="insights-sidebar" aria-label="Interview insights">
        <section className="match-panel">
          <p className="aside-eyebrow">Match Score</p>
          <div className="score-ring" style={{ "--score": `${report.matchScore}%` }}>
            <strong>{report.matchScore}<small>%</small></strong>
          </div>
          <p className="match-caption">Strong match for this role</p>
        </section>

        <section className="skill-panel">
          <div className="aside-title-row">
            <h2>Skill Gaps</h2>
          </div>
          <ul className="skill-list">
            {report.skillGaps.map((gap) => (
              <li className={`skill-item severity-${gap.severity}`} key={gap.skill}>
                <span className="severity-dot" aria-hidden="true" />
                <span>{gap.skill}</span>
                <small>{gap.severity}</small>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </main>
  );
};

export default Interview