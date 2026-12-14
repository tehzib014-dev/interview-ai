import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";

const LogoutButton = () => {
  const { handleLogout, loading, error } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await handleLogout();
      if (result) {
        navigate("/login", { replace: true });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="logout-control">
      <button
        type="button"
        className="button primary-button"
        onClick={handleSubmit}
        disabled={submitting || loading}
        aria-label="Log out"
      >
        {submitting ? "Logging out..." : "Log out"}
      </button>
      {error && <p role="alert" className="logout-error">{error}</p>}
    </div>
  );
};

export default LogoutButton;
