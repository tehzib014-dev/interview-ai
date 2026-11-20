
import "../style/interview.scss";

const report = {
  matchScore: 85,
  technicalQuestions: [
    {
      question: "How do you handle authentication in a MERN stack application, and why did you choose JWT with HTTP-only cookies?",
      intention: "To evaluate the candidate's understanding of secure session management and modern security practices.",
      answer: "Explain that JWTs are stateless. Mention that storing the token in an HTTP-only cookie prevents XSS attacks by making the token inaccessible to JavaScript, increasing security compared to local storage.",
    },
    {
      question: "Can you explain the difference between a relational database (SQL) and a NoSQL database (MongoDB) based on your experience?",
      intention: "To check if the candidate understands data modeling trade-offs.",
      answer: "Discuss schema rigidity in SQL versus flexible document storage in MongoDB. Mention scenarios like using SQL for structured transactional data and MongoDB for rapid prototyping or unstructured data.",
    },
    {
      question: "What is the role of middleware in an Express.js application, and can you provide an example of when you used it?",
      intention: "To test understanding of the request-response cycle and backend architecture.",
      answer: "Define middleware as functions that execute during the request-response cycle. Use authentication verification or error handling as a practical example.",
    },
  ],
  behavioralQuestions: [
    {
      question: "Tell me about a time you encountered a technical issue that you couldn't immediately solve. How did you handle it?",
      intention: "To assess problem-solving methodology, persistence, and resourcefulness.",
      answer: "Use the STAR method (Situation, Task, Action, Result). Focus on documentation, official resources, and breaking the problem into smaller parts.",
    },
    {
      question: "As someone working as an IT Operator while learning development, how do you manage your time and prioritize tasks?",
      intention: "To evaluate time management skills and discipline.",
      answer: "Highlight a structured routine, such as dedicated learning hours, and explain how analytical skills from the IT Operator role help organize coding projects.",
    },
  ],
  skillGaps: [
    { skill: "Advanced System Design and Scalability concepts", severity: "medium" },
    { skill: "Unit testing (Jest/Mocha/Chai)", severity: "high" },
    { skill: "Formal CS fundamentals (Data Structures & Algorithms)", severity: "medium" },
  ],
  preparationPlan: [
    {
      day: 1,
      focus: "Reviewing Core Concepts",
      tasks: [
        "Review JavaScript ES6+ features and asynchronous programming (Promises/Async-Await).",
        "Deep dive into Express.js middleware and error handling.",
      ],
    },
    {
      day: 2,
      focus: "Security and Database",
      tasks: [
        "Practice implementing protected routes and role-based access control.",
        "Compare SQL vs NoSQL performance and use cases using real examples.",
      ],
    },
    {
      day: 3,
      focus: "Testing and Quality",
      tasks: [
        "Learn the basics of writing a simple unit test for a Node.js API using Jest.",
        "Refactor an existing project to ensure code cleanliness and proper documentation.",
      ],
    },
    {
      day: 4,
      focus: "Behavioral Preparation",
      tasks: [
        "Draft responses for common behavioral questions using the STAR method.",
        "Prepare to articulate how your current data management role translates to software development discipline.",
      ],
    },
    {
      day: 5,
      focus: "Mock Interview and Review",
      tasks: [
        "Conduct a mock interview focused on explaining project architecture.",
        "Review GitHub repositories to ensure code is clean, documented, and includes a README.",
      ],
    },
  ],
};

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
  return (
    <main className="interview-page">
      <aside className="interview-sidebar" aria-label="Report sections">
        <p className="sidebar-label">Sections</p>
        <nav className="report-nav">
          <a href="#technical-questions"><span className="nav-icon" aria-hidden="true">&lt;&gt;</span>Technical Questions</a>
          <a href="#behavioral-questions"><span className="nav-icon" aria-hidden="true">□</span>Behavioral Questions</a>
          <a href="#roadmap"><span className="nav-icon" aria-hidden="true">↗</span>Road Map</a>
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