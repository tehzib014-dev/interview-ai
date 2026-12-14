import {useState} from 'react'
import '../auth.form.scss'
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';

const Login = () => {

    const {loading, error, handleLogin} = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        const data = await handleLogin({email,password})
        if (data) navigate("/")
    }

    if (loading) {
        return (<main><h1>loading....</h1></main>)
    }

  return (
    <div>
      <main>
        <div className="form-container">
            <h1>Login</h1>


            <form onSubmit={handleSubmit}>
                <div className="input-group">
                    <label htmlFor="email">Email</label>
                    <input
                    onChange={(e) => setEmail(e.target.value)}
                     type="email" id="email" name="email" placeholder="Enter email address"
                     autoComplete="email" required />
                </div>
                <div className="input-group">
                    <label htmlFor="password">Password</label>
                    <input
                    onChange={(e) => setPassword(e.target.value)}
                     type="password" id="password" name="password" placeholder="Enter password"
                     autoComplete="current-password" required />
                </div>
                <button className="button primary-button" type="submit" disabled={loading}>
                  {loading ? "Logging in..." : "Login"}
                </button>
            </form>
              {error && <p role="alert">{error}</p>}
            
            <p>Don't have an account? <Link to={"/register"}>Register</Link></p>
        </div>
      </main>
    </div>
  )
}

export default Login
