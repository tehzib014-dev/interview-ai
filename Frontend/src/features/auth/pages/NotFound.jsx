import { Link } from "react-router";

const NotFound = () => (
  <main>
    <div className="form-container">
      <h1>Page not found</h1>
      <p role="alert">The page you requested does not exist.</p>
      <Link to="/">Return to the dashboard</Link>
    </div>
  </main>
);

export default NotFound;
